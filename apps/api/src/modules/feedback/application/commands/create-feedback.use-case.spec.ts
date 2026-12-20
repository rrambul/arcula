import { Test, TestingModule } from "@nestjs/testing";
import { CreateFeedbackUseCase, buildWebhookContent } from "./create-feedback.use-case";
import {
  FEEDBACK_REPOSITORY,
  type IFeedbackRepository,
} from "../../domain/repositories/feedback.repository.interface";
import { FeedbackEntity } from "../../domain/entities/feedback.entity";
import type { CreateFeedbackInput } from "@arcula/shared-validators";
import { FeedbackType } from "@arcula/shared-types";

describe("CreateFeedbackUseCase", () => {
  let useCase: CreateFeedbackUseCase;
  let mockRepository: jest.Mocked<IFeedbackRepository>;

  const mockUserId = "user-1";
  const mockFeedbackId = "fb-1";

  const makeEntity = (input: CreateFeedbackInput) =>
    new FeedbackEntity({
      id: mockFeedbackId,
      userId: mockUserId,
      type: input.type,
      message: input.message,
      pageUrl: input.pageUrl ?? null,
      appVersion: input.appVersion ?? null,
      userAgent: input.userAgent ?? null,
      createdAt: new Date(),
    });

  beforeEach(async () => {
    mockRepository = { create: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CreateFeedbackUseCase,
        { provide: FEEDBACK_REPOSITORY, useValue: mockRepository },
      ],
    }).compile();

    useCase = module.get<CreateFeedbackUseCase>(CreateFeedbackUseCase);
  });

  afterEach(() => {
    jest.clearAllMocks();
    delete process.env.FEEDBACK_WEBHOOK_URL;
  });

  describe("happy path", () => {
    const input: CreateFeedbackInput = {
      type: FeedbackType.BUG,
      message: "The export button is broken",
      pageUrl: "/transactions",
      appVersion: "0.2.9-beta.1",
      userAgent: "jest",
    };

    beforeEach(() => mockRepository.create.mockResolvedValue(makeEntity(input)));

    it("persists the feedback with normalized context and returns a plain object", async () => {
      const result = await useCase.execute(mockUserId, input);

      expect(mockRepository.create).toHaveBeenCalledWith({
        userId: mockUserId,
        type: FeedbackType.BUG,
        message: "The export button is broken",
        pageUrl: "/transactions",
        appVersion: "0.2.9-beta.1",
        userAgent: "jest",
      });
      expect(result).toMatchObject({
        id: mockFeedbackId,
        userId: mockUserId,
        type: FeedbackType.BUG,
        message: "The export button is broken",
      });
    });

    it("coalesces missing context fields to null", async () => {
      await useCase.execute(mockUserId, { type: FeedbackType.FEEDBACK, message: "Love the app" });

      expect(mockRepository.create).toHaveBeenCalledWith(
        expect.objectContaining({ pageUrl: null, appVersion: null, userAgent: null }),
      );
    });
  });

  describe("error cases", () => {
    it("propagates repository errors", async () => {
      mockRepository.create.mockRejectedValue(new Error("db down"));

      await expect(
        useCase.execute(mockUserId, { type: FeedbackType.SUPPORT, message: "help" }),
      ).rejects.toThrow("db down");
    });
  });

  describe("webhook notification", () => {
    const originalFetch = global.fetch;
    let fetchMock: jest.Mock;
    const input: CreateFeedbackInput = { type: FeedbackType.BUG, message: "broken" };

    beforeEach(() => {
      fetchMock = jest.fn().mockResolvedValue({ ok: true, status: 200 });
      global.fetch = fetchMock;
      mockRepository.create.mockResolvedValue(makeEntity(input));
    });

    afterEach(() => {
      global.fetch = originalFetch;
    });

    it("does not call the webhook when FEEDBACK_WEBHOOK_URL is unset", async () => {
      await useCase.execute(mockUserId, input);
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it("POSTs to the webhook when FEEDBACK_WEBHOOK_URL is set", async () => {
      process.env.FEEDBACK_WEBHOOK_URL = "https://hooks.example.com/abc";

      await useCase.execute(mockUserId, input);

      expect(fetchMock).toHaveBeenCalledWith(
        "https://hooks.example.com/abc",
        expect.objectContaining({ method: "POST" }),
      );
    });

    it("neutralises mentions and wraps the message in a fenced code block", async () => {
      process.env.FEEDBACK_WEBHOOK_URL = "https://hooks.example.com/abc";
      mockRepository.create.mockResolvedValue(makeEntity(input));

      await useCase.execute(mockUserId, {
        type: FeedbackType.BUG,
        message: "@everyone look ```rm -rf``` <@123> [x](https://evil.example)",
        pageUrl: "/transactions",
        appVersion: "1.0.0",
      });

      const body = JSON.parse(fetchMock.mock.calls[0][1].body);
      expect(body.allowed_mentions).toEqual({ parse: [] });
      expect(body.content).toBe(body.text);
      expect(body.content).toContain(
        "\n```\n@everyone look rm -rf <@123> [x](https://evil.example)\n```",
      );
      expect(body.content).not.toContain("```rm");
      expect(body.content).toContain("_/transactions · 1.0.0_");
    });

    it("still resolves when the webhook request fails", async () => {
      process.env.FEEDBACK_WEBHOOK_URL = "https://hooks.example.com/abc";
      fetchMock.mockRejectedValue(new Error("network"));

      await expect(useCase.execute(mockUserId, input)).resolves.toMatchObject({
        id: mockFeedbackId,
      });
    });
  });

  describe("buildWebhookContent", () => {
    it("strips backticks from the message so it cannot escape the fence", () => {
      const content = buildWebhookContent("user-1", {
        type: FeedbackType.FEEDBACK,
        message: "a `b` ``` c",
      });
      const fenced = content.split("```");
      // Opening fence, the body, closing fence → exactly 3 parts.
      expect(fenced).toHaveLength(3);
      expect(fenced[1]).toBe("\na b  c\n");
    });

    it("omits the context line when no page/version is given", () => {
      const content = buildWebhookContent("user-1", { type: FeedbackType.SUPPORT, message: "hi" });
      expect(content).toBe("🟢 *SUPPORT* from `user-1`\n```\nhi\n```");
    });

    it("flattens backticks and newlines in context and user id", () => {
      const content = buildWebhookContent("u`1\nx", {
        type: FeedbackType.BUG,
        message: "m",
        pageUrl: "/p`age\r\n@here",
      });
      expect(content).toContain("from `u 1 x`");
      expect(content).toContain("_/p age  @here_");
    });
  });
});
