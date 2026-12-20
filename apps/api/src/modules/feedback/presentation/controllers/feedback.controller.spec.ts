import { FeedbackController } from "./feedback.controller";
import { FeedbackType } from "@arcula/shared-types";

describe("FeedbackController", () => {
  let controller: FeedbackController;
  const mockCreateFeedback = { execute: jest.fn() };

  beforeEach(() => {
    controller = new FeedbackController(mockCreateFeedback as any);
    jest.clearAllMocks();
  });

  it("create delegates to the createFeedback use case with the user id and body", async () => {
    const body = {
      type: FeedbackType.SUPPORT,
      message: "How do I export?",
      pageUrl: "/settings",
      appVersion: "0.2.9-beta.1",
      userAgent: "jest",
    };

    await controller.create("user-1", body);

    expect(mockCreateFeedback.execute).toHaveBeenCalledWith("user-1", body);
  });
});
