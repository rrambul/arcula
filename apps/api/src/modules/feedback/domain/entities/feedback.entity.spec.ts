import { FeedbackEntity, FeedbackProps } from "./feedback.entity";
import { FeedbackType } from "@arcula/shared-types";

describe("FeedbackEntity", () => {
  const baseProps: FeedbackProps = {
    id: "fb-1",
    userId: "user-1",
    type: FeedbackType.BUG,
    message: "The export button is broken",
    pageUrl: "/transactions",
    appVersion: "0.2.9-beta.1",
    userAgent: "jest",
    createdAt: new Date("2026-06-17"),
  };

  it("exposes all props via getters", () => {
    const entity = new FeedbackEntity(baseProps);

    expect(entity.id).toBe("fb-1");
    expect(entity.userId).toBe("user-1");
    expect(entity.type).toBe(FeedbackType.BUG);
    expect(entity.message).toBe("The export button is broken");
    expect(entity.pageUrl).toBe("/transactions");
    expect(entity.appVersion).toBe("0.2.9-beta.1");
    expect(entity.userAgent).toBe("jest");
    expect(entity.createdAt).toEqual(new Date("2026-06-17"));
  });

  it("returns a plain object via toPlain()", () => {
    const entity = new FeedbackEntity(baseProps);
    expect(entity.toPlain()).toEqual(baseProps);
  });

  it("preserves null context fields", () => {
    const entity = new FeedbackEntity({
      ...baseProps,
      pageUrl: null,
      appVersion: null,
      userAgent: null,
    });

    expect(entity.pageUrl).toBeNull();
    expect(entity.appVersion).toBeNull();
    expect(entity.userAgent).toBeNull();
  });
});
