import { describe, it, expect } from "vitest";
import { ApiError } from "./api-error";

describe("ApiError", () => {
  it("creates an error with correct properties", () => {
    const error = new ApiError("Not found", 404, "req-123");

    expect(error.message).toBe("Not found");
    expect(error.statusCode).toBe(404);
    expect(error.requestId).toBe("req-123");
    expect(error.name).toBe("ApiError");
    expect(error).toBeInstanceOf(Error);
  });

  it("handles null requestId", () => {
    const error = new ApiError("Server error", 500, null);

    expect(error.requestId).toBeNull();
  });

  it("stores validation errors", () => {
    const errors = { email: ["invalid format"], name: ["required"] };
    const error = new ApiError("Validation failed", 400, "req-456", errors);

    expect(error.errors).toEqual(errors);
  });

  describe("isValidation", () => {
    it("returns true for 400 with errors", () => {
      const error = new ApiError("Bad request", 400, null, { field: ["error"] });
      expect(error.isValidation).toBe(true);
    });

    it("returns false for 400 without errors", () => {
      const error = new ApiError("Bad request", 400, null);
      expect(error.isValidation).toBe(false);
    });

    it("returns false for non-400 with errors", () => {
      const error = new ApiError("Server error", 500, null, { field: ["error"] });
      expect(error.isValidation).toBe(false);
    });
  });

  describe("isUnauthorized", () => {
    it("returns true for 401", () => {
      const error = new ApiError("Unauthorized", 401, null);
      expect(error.isUnauthorized).toBe(true);
    });

    it("returns false for other status codes", () => {
      const error = new ApiError("Forbidden", 403, null);
      expect(error.isUnauthorized).toBe(false);
    });
  });

  describe("isNotFound", () => {
    it("returns true for 404", () => {
      const error = new ApiError("Not found", 404, null);
      expect(error.isNotFound).toBe(true);
    });

    it("returns false for other status codes", () => {
      const error = new ApiError("Gone", 410, null);
      expect(error.isNotFound).toBe(false);
    });
  });

  describe("isServer", () => {
    it("returns true for 500", () => {
      const error = new ApiError("Internal server error", 500, null);
      expect(error.isServer).toBe(true);
    });

    it("returns true for 502", () => {
      const error = new ApiError("Bad gateway", 502, null);
      expect(error.isServer).toBe(true);
    });

    it("returns false for 4xx", () => {
      const error = new ApiError("Not found", 404, null);
      expect(error.isServer).toBe(false);
    });
  });
});
