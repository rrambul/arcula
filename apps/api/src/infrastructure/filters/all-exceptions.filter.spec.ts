import { HttpException, HttpStatus } from "@nestjs/common";
import * as Sentry from "@sentry/nestjs";
import { AllExceptionsFilter, describeError } from "./all-exceptions.filter";
import { DomainRuleViolation } from "../../shared/domain/domain-rule-violation";

jest.mock("@sentry/nestjs", () => ({
  captureException: jest.fn(),
}));

describe("AllExceptionsFilter", () => {
  let filter: AllExceptionsFilter;
  let mockLogger: { setContext: jest.Mock; error: jest.Mock };
  let mockResponse: { status: jest.Mock; json: jest.Mock };
  let mockRequest: { id: string };
  let mockHost: any;

  beforeEach(() => {
    mockLogger = { setContext: jest.fn(), error: jest.fn() };
    filter = new AllExceptionsFilter(mockLogger as any);

    mockResponse = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn(),
    };
    mockRequest = { id: "req-123" };
    mockHost = {
      switchToHttp: () => ({
        getRequest: () => mockRequest,
        getResponse: () => mockResponse,
      }),
    };
  });

  it("answers a DomainRuleViolation as 400 with its message, without logging it", () => {
    jest.mocked(Sentry.captureException).mockClear();
    filter.catch(new DomainRuleViolation("This purchase is already confirmed"), mockHost);

    expect(mockResponse.status).toHaveBeenCalledWith(400);
    expect(mockResponse.json).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: 400,
        error: "Bad Request",
        message: "This purchase is already confirmed",
        requestId: "req-123",
      }),
    );
    expect(mockLogger.error).not.toHaveBeenCalled();
    expect(Sentry.captureException).not.toHaveBeenCalled();
  });

  it("handles HttpException with string response", () => {
    const exception = new HttpException("Not found", HttpStatus.NOT_FOUND);
    filter.catch(exception, mockHost);

    expect(mockResponse.status).toHaveBeenCalledWith(404);
    expect(mockResponse.json).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: 404,
        message: "Not found",
        requestId: "req-123",
      }),
    );
  });

  it("handles HttpException with object response", () => {
    const exception = new HttpException(
      { message: "Validation failed", errors: { name: ["required"] } },
      HttpStatus.BAD_REQUEST,
    );
    filter.catch(exception, mockHost);

    expect(mockResponse.status).toHaveBeenCalledWith(400);
    const jsonArg = mockResponse.json.mock.calls[0][0];
    expect(jsonArg.message).toBe("Validation failed");
    expect(jsonArg.errors).toEqual({ name: ["required"] });
  });

  it("handles unknown exceptions as 500", () => {
    const exception = new Error("Something broke");
    filter.catch(exception, mockHost);

    expect(mockResponse.status).toHaveBeenCalledWith(500);
    expect(mockLogger.error).toHaveBeenCalledWith(
      { err: expect.objectContaining({ name: "Error", message: "Something broke" }) },
      "Unhandled exception",
    );
  });

  it("logs only name/message/code/stack of unknown errors, never the raw object", () => {
    class PrismaLikeError extends Error {
      code = "P2002";
      clientVersion = "6.0.0";
      meta = { target: ["email"] };
      query = { data: { email: "secret@example.com" } };
    }
    const exception = new PrismaLikeError("Unique constraint failed");
    filter.catch(exception, mockHost);

    const [logged] = mockLogger.error.mock.calls[0];
    expect(logged.err).toEqual({
      name: "Error",
      message: "Unique constraint failed",
      code: "P2002",
      stack: expect.stringContaining("Unique constraint failed"),
    });
    expect(JSON.stringify(logged)).not.toContain("secret@example.com");
    expect(logged.err).not.toBe(exception);
  });

  it("captures 5xx HttpExceptions in Sentry", () => {
    const exception = new HttpException("Gateway timeout", HttpStatus.GATEWAY_TIMEOUT);
    filter.catch(exception, mockHost);

    expect(Sentry.captureException).toHaveBeenCalledWith(exception);
  });

  it("captures non-Http exceptions in Sentry", () => {
    const exception = new TypeError("undefined is not a function");
    filter.catch(exception, mockHost);

    expect(Sentry.captureException).toHaveBeenCalledWith(exception);
  });

  it("handles HttpException with empty object response", () => {
    const exception = new HttpException({}, HttpStatus.BAD_REQUEST);
    filter.catch(exception, mockHost);

    expect(mockResponse.status).toHaveBeenCalledWith(400);
    const jsonArg = mockResponse.json.mock.calls[0][0];
    expect(jsonArg.statusCode).toBe(400);
    expect(jsonArg.message).toBe("Internal server error");
    expect(jsonArg.errors).toBeUndefined();
  });

  it("handles object response with message but no errors", () => {
    const exception = new HttpException({ message: "Bad input" }, HttpStatus.BAD_REQUEST);
    filter.catch(exception, mockHost);

    const jsonArg = mockResponse.json.mock.calls[0][0];
    expect(jsonArg.message).toBe("Bad input");
    expect(jsonArg.errors).toBeUndefined();
  });

  it("handles object response with errors but no message", () => {
    const exception = new HttpException(
      { errors: { field: ["required"] } },
      HttpStatus.BAD_REQUEST,
    );
    filter.catch(exception, mockHost);

    const jsonArg = mockResponse.json.mock.calls[0][0];
    expect(jsonArg.message).toBe("Internal server error");
    expect(jsonArg.errors).toEqual({ field: ["required"] });
  });

  it("handles status code not in HttpStatus enum", () => {
    const exception = new HttpException("test", 499);
    filter.catch(exception, mockHost);

    expect(mockResponse.status).toHaveBeenCalledWith(499);
    const jsonArg = mockResponse.json.mock.calls[0][0];
    expect(jsonArg.error).toBe("Error");
  });

  it("includes timestamp in response", () => {
    filter.catch(new HttpException("Test", 400), mockHost);

    const jsonArg = mockResponse.json.mock.calls[0][0];
    expect(jsonArg.timestamp).toBeDefined();
    expect(new Date(jsonArg.timestamp).getTime()).not.toBeNaN();
  });
});

describe("describeError", () => {
  it("summarises an Error with a string code", () => {
    const err = Object.assign(new TypeError("bad"), { code: "E_BAD" });
    expect(describeError(err)).toMatchObject({ name: "TypeError", message: "bad", code: "E_BAD" });
    expect(describeError(err).stack).toContain("bad");
  });

  it("stringifies a numeric code and omits other code types", () => {
    expect(describeError(Object.assign(new Error("x"), { code: 42 })).code).toBe("42");
    expect(
      describeError(Object.assign(new Error("x"), { code: { nested: 1 } })).code,
    ).toBeUndefined();
    expect(describeError(new Error("x")).code).toBeUndefined();
  });

  it("omits the stack when there is none", () => {
    const err = new Error("no stack");
    err.stack = undefined;
    expect(describeError(err)).toEqual({ name: "Error", message: "no stack" });
  });

  it("handles plain objects", () => {
    expect(describeError({ name: "Custom", message: "m", code: "C1", payload: "hidden" })).toEqual({
      name: "Custom",
      message: "m",
      code: "C1",
    });
    expect(describeError({})).toEqual({ name: "NonError", message: "Non-Error thrown" });
    expect(describeError({ code: 7 })).toEqual({ name: "NonError", message: "Non-Error thrown" });
  });

  it("handles primitives and null", () => {
    expect(describeError("oops")).toEqual({ name: "NonError", message: "oops" });
    expect(describeError(null)).toEqual({ name: "NonError", message: "null" });
    expect(describeError(undefined)).toEqual({ name: "NonError", message: "undefined" });
  });
});
