import { FeedbackMapper } from "./feedback.mapper";

describe("FeedbackMapper", () => {
  const now = new Date();

  const basePrismaFeedback = {
    id: "fb-1",
    userId: "user-1",
    type: "BUG",
    message: "Something broke",
    pageUrl: "/funds",
    appVersion: "0.2.9-beta.1",
    userAgent: "Mozilla/5.0",
    createdAt: now,
  };

  it("maps a Prisma record to a domain entity", () => {
    const entity = FeedbackMapper.toDomain(basePrismaFeedback as any);

    expect(entity.id).toBe("fb-1");
    expect(entity.userId).toBe("user-1");
    expect(entity.type).toBe("BUG");
    expect(entity.message).toBe("Something broke");
    expect(entity.pageUrl).toBe("/funds");
    expect(entity.appVersion).toBe("0.2.9-beta.1");
    expect(entity.userAgent).toBe("Mozilla/5.0");
    expect(entity.createdAt).toBe(now);
  });

  it("handles null context fields", () => {
    const entity = FeedbackMapper.toDomain({
      ...basePrismaFeedback,
      pageUrl: null,
      appVersion: null,
      userAgent: null,
    } as any);

    expect(entity.pageUrl).toBeNull();
    expect(entity.appVersion).toBeNull();
    expect(entity.userAgent).toBeNull();
  });
});
