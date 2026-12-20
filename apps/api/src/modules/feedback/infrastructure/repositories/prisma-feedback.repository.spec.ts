import { PrismaFeedbackRepository } from "./prisma-feedback.repository";
import { PrismaUnitOfWork } from "../../../../infrastructure/unit-of-work/prisma-unit-of-work";
import { FeedbackType } from "@arcula/shared-types";

describe("PrismaFeedbackRepository", () => {
  let repo: PrismaFeedbackRepository;
  let mockPrisma: any;

  const mockRecord = {
    id: "fb-1",
    userId: "user-1",
    type: "BUG",
    message: "broken",
    pageUrl: "/transactions",
    appVersion: "0.2.9-beta.1",
    userAgent: "jest",
    createdAt: new Date(),
  };

  beforeEach(() => {
    mockPrisma = {
      feedback: {
        create: jest.fn().mockResolvedValue(mockRecord),
      },
    };
    repo = new PrismaFeedbackRepository(new PrismaUnitOfWork(mockPrisma));
  });

  it("create calls prisma.feedback.create and returns a mapped entity", async () => {
    const data = {
      userId: "user-1",
      type: FeedbackType.BUG,
      message: "broken",
      pageUrl: "/transactions",
      appVersion: "0.2.9-beta.1",
      userAgent: "jest",
    };

    const result = await repo.create(data);

    expect(mockPrisma.feedback.create).toHaveBeenCalledWith({ data });
    expect(result.id).toBe("fb-1");
    expect(result.type).toBe("BUG");
  });
});
