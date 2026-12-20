import { RequestIdMiddleware, resolveRequestId } from "./request-id.middleware";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

describe("RequestIdMiddleware", () => {
  let middleware: RequestIdMiddleware;

  beforeEach(() => {
    middleware = new RequestIdMiddleware();
  });

  it("uses existing x-request-id header if present", () => {
    const req = { headers: { "x-request-id": "existing-id" } } as any;
    const res = { setHeader: jest.fn() } as any;
    const next = jest.fn();

    middleware.use(req, res, next);

    expect(req.id).toBe("existing-id");
    expect(res.setHeader).toHaveBeenCalledWith("x-request-id", "existing-id");
    expect(next).toHaveBeenCalled();
  });

  it("generates a UUID when no x-request-id header", () => {
    const req = { headers: {} } as any;
    const res = { setHeader: jest.fn() } as any;
    const next = jest.fn();

    middleware.use(req, res, next);

    expect(req.id).toBeDefined();
    expect(req.id).toMatch(UUID_RE);
    expect(res.setHeader).toHaveBeenCalledWith("x-request-id", req.id);
    expect(next).toHaveBeenCalled();
  });

  it("replaces a malformed client id with a fresh UUID", () => {
    const req = { headers: { "x-request-id": "bad id\r\nX-Injected: 1" } } as any;
    const res = { setHeader: jest.fn() } as any;

    middleware.use(req, res, jest.fn());

    expect(req.id).toMatch(UUID_RE);
    expect(res.setHeader).toHaveBeenCalledWith("x-request-id", req.id);
  });
});

describe("resolveRequestId", () => {
  it.each(["abc", "req-123", "a.b_c-D", "550e8400-e29b-41d4-a716-446655440000", "x".repeat(64)])(
    "accepts %p",
    (id) => {
      expect(resolveRequestId(id)).toBe(id);
    },
  );

  it.each(["", " ", "has space", "x".repeat(65), "semi;colon", "new\nline", "ünïcödé", "<script>"])(
    "rejects %p and generates a UUID",
    (id) => {
      const out = resolveRequestId(id);
      expect(out).not.toBe(id);
      expect(out).toMatch(UUID_RE);
    },
  );

  it("ignores non-string headers (array form)", () => {
    expect(resolveRequestId(["a", "b"])).toMatch(UUID_RE);
    expect(resolveRequestId(undefined)).toMatch(UUID_RE);
  });
});
