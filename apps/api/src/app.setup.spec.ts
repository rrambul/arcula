import { Body, Controller, Get, Module, Post, Req } from "@nestjs/common";
import type { NestExpressApplication } from "@nestjs/platform-express";
import type { Request } from "express";
import { Test } from "@nestjs/testing";
import request from "supertest";
import { applyGlobalMiddleware, parseTrustProxyHops } from "./app.setup";

// A payload comfortably above compression's default 1KB threshold.
const BIG_PAYLOAD = "x".repeat(4096);

@Controller("probe")
class ProbeController {
  @Get()
  get() {
    return { data: BIG_PAYLOAD };
  }

  @Get("ip")
  ip(@Req() req: Request) {
    return { ip: req.ip };
  }

  @Post("echo")
  echo(@Body() body: unknown) {
    return { body: body ?? null };
  }
}

@Module({ controllers: [ProbeController] })
class ProbeModule {}

describe("applyGlobalMiddleware", () => {
  let app: NestExpressApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [ProbeModule],
    }).compile();

    // eslint-disable-next-line @typescript-eslint/no-unsafe-class-instance-assignment -- Nest declares its options bag as a class but takes a plain object
    app = moduleRef.createNestApplication<NestExpressApplication>({ bodyParser: false });
    applyGlobalMiddleware(app);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it("gzips responses when the client accepts gzip", async () => {
    const res = await request(app.getHttpServer()).get("/api/probe").set("Accept-Encoding", "gzip");

    expect(res.status).toBe(200);
    expect(res.headers["content-encoding"]).toBe("gzip");
    // superagent transparently decompresses, so the body is still intact.
    expect(res.body.data).toBe(BIG_PAYLOAD);
  });

  it("does not compress when the client opts out", async () => {
    const res = await request(app.getHttpServer())
      .get("/api/probe")
      .set("Accept-Encoding", "identity");

    expect(res.status).toBe(200);
    expect(res.headers["content-encoding"]).toBeUndefined();
  });

  it("parses JSON bodies but never form-encoded ones (no login CSRF by HTML form)", async () => {
    const json = await request(app.getHttpServer()).post("/api/probe/echo").send({ a: 1 });
    expect(json.body).toEqual({ body: { a: 1 } });
    const form = await request(app.getHttpServer())
      .post("/api/probe/echo")
      .type("form")
      .send("email=a%40b.co&password=x");
    expect(form.body.body ?? {}).toEqual({});
  });

  it("sends no CORS headers: only the app's own origin calls the API", async () => {
    const res = await request(app.getHttpServer())
      .options("/api/probe")
      .set("Origin", "https://evil.example")
      .set("Access-Control-Request-Method", "POST");
    expect(res.headers["access-control-allow-origin"]).toBeUndefined();
  });

  it("applies helmet security headers", async () => {
    const res = await request(app.getHttpServer())
      .get("/api/probe")
      .set("Accept-Encoding", "identity");

    expect(res.headers["x-content-type-options"]).toBe("nosniff");
  });

  it("mounts routes under the /api global prefix", async () => {
    const prefixed = await request(app.getHttpServer()).get("/api/probe");
    const unprefixed = await request(app.getHttpServer()).get("/probe");

    expect(prefixed.status).toBe(200);
    expect(unprefixed.status).toBe(404);
  });

  it("ignores X-Forwarded-For by default (no trusted proxy)", async () => {
    const res = await request(app.getHttpServer())
      .get("/api/probe/ip")
      .set("X-Forwarded-For", "203.0.113.9");

    expect(res.status).toBe(200);
    expect(res.body.ip).not.toBe("203.0.113.9");
  });
});

describe("applyGlobalMiddleware with trustProxyHops", () => {
  let app: NestExpressApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [ProbeModule] }).compile();
    // eslint-disable-next-line @typescript-eslint/no-unsafe-class-instance-assignment -- Nest declares its options bag as a class but takes a plain object
    app = moduleRef.createNestApplication<NestExpressApplication>({ bodyParser: false });
    applyGlobalMiddleware(app, { trustProxyHops: 1 });
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it("takes req.ip from exactly one X-Forwarded-For hop", async () => {
    const res = await request(app.getHttpServer())
      .get("/api/probe/ip")
      // A client-forged address first, then the one the edge appended.
      .set("X-Forwarded-For", "198.51.100.1, 203.0.113.9");

    expect(res.status).toBe(200);
    expect(res.body.ip).toBe("203.0.113.9");
  });
});

describe("parseTrustProxyHops", () => {
  it("defaults to 1 when unset or blank", () => {
    expect(parseTrustProxyHops(undefined)).toBe(1);
    expect(parseTrustProxyHops("")).toBe(1);
    expect(parseTrustProxyHops("  ")).toBe(1);
  });

  it("accepts non-negative integers, including 0 to disable", () => {
    expect(parseTrustProxyHops("0")).toBe(0);
    expect(parseTrustProxyHops("2")).toBe(2);
  });

  it("falls back on garbage", () => {
    expect(parseTrustProxyHops("-1")).toBe(1);
    expect(parseTrustProxyHops("1.5")).toBe(1);
    expect(parseTrustProxyHops("loopback")).toBe(1);
    expect(parseTrustProxyHops("abc", 0)).toBe(0);
  });
});
