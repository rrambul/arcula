import { ROUTE_ARGS_METADATA } from "@nestjs/common/constants";
import { CurrentUserId } from "./current-user.decorator";

type ParamFactory = (data: unknown, ctx: unknown) => unknown;

function getParamDecoratorFactory(decorator: () => ParameterDecorator): ParamFactory {
  class Test {
    public test(@decorator() value: unknown) {
      return value;
    }
  }
  const args = Reflect.getMetadata(ROUTE_ARGS_METADATA, Test, "test") as Record<
    string,
    { factory: ParamFactory }
  >;
  const key = Object.keys(args)[0] as string;
  return args[key]!.factory;
}

describe("CurrentUserId", () => {
  let factory: ParamFactory;

  beforeEach(() => {
    factory = getParamDecoratorFactory(CurrentUserId);
  });

  it("returns userId from request object", () => {
    const mockCtx = {
      switchToHttp: () => ({
        getRequest: () => ({ userId: "user-abc-123" }),
      }),
    };

    const result = factory(undefined, mockCtx);
    expect(result).toBe("user-abc-123");
  });

  it("returns undefined when userId is not set", () => {
    const mockCtx = {
      switchToHttp: () => ({
        getRequest: () => ({}),
      }),
    };

    const result = factory(undefined, mockCtx);
    expect(result).toBeUndefined();
  });
});
