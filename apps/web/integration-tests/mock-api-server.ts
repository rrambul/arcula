import http from "http";
import { randomUUID } from "crypto";

/**
 * Stands in for the API's auth routes during E2E runs. The browser calls
 * /api/* on the Next dev server, which rewrites to API_INTERNAL_URL
 * (localhost:3001 by default), so this server answers there. Each test mocks
 * the data routes it needs with page.route, before the request leaves the
 * browser; anything that reaches this server unmocked gets a 500, as a dead
 * API would.
 */

export const TEST_USER = {
  id: "00000000-0000-0000-0000-000000000001",
  email: "test@example.com",
  password: "testpassword123",
};

const COOKIE = "arcula_refresh";

function session(id: string, email: string) {
  return {
    // Never verified: the data routes are mocked in the browser.
    accessToken: `mock-access-${randomUUID()}`,
    expiresIn: 900,
    user: { id, email, role: "ADMIN" },
  };
}

function readBody(req: http.IncomingMessage): Promise<Record<string, unknown>> {
  return new Promise((resolve) => {
    let raw = "";
    req.on("data", (chunk: Buffer) => (raw += chunk.toString()));
    req.on("end", () => {
      try {
        resolve(raw ? (JSON.parse(raw) as Record<string, unknown>) : {});
      } catch {
        resolve({});
      }
    });
  });
}

function json(
  res: http.ServerResponse,
  status: number,
  body?: unknown,
  headers: Record<string, string> = {},
) {
  res.writeHead(status, { "Content-Type": "application/json", ...headers });
  res.end(body === undefined ? undefined : JSON.stringify(body));
}

const setCookie = (token: string) =>
  `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=2592000`;
const clearCookie = `${COOKIE}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0`;

function hasCookie(req: http.IncomingMessage): boolean {
  return (req.headers.cookie ?? "")
    .split(/;\s*/)
    .some((c) => c.startsWith(`${COOKIE}=`) && c.length > COOKIE.length + 1);
}

async function handle(req: http.IncomingMessage, res: http.ServerResponse) {
  const path = (req.url ?? "").split("?")[0];
  const route = `${req.method} ${path}`;

  switch (route) {
    case "GET /api/auth/setup": {
      json(res, 200, { needsSetup: false, signupOpen: true, emailEnabled: true });
      return;
    }
    case "POST /api/auth/login": {
      const body = await readBody(req);
      if (body.email === TEST_USER.email && body.password === TEST_USER.password) {
        json(res, 200, session(TEST_USER.id, TEST_USER.email), {
          "Set-Cookie": setCookie(randomUUID()),
        });
        return;
      }
      json(res, 401, { message: "Wrong email or password." });
      return;
    }
    case "POST /api/auth/signup": {
      const body = await readBody(req);
      if (body.email === TEST_USER.email) {
        json(res, 409, { message: "An account with this email already exists." });
        return;
      }
      json(res, 201, session(randomUUID(), String(body.email)), {
        "Set-Cookie": setCookie(randomUUID()),
      });
      return;
    }
    case "POST /api/auth/refresh":
      if (hasCookie(req)) {
        json(res, 200, session(TEST_USER.id, TEST_USER.email), {
          "Set-Cookie": setCookie(randomUUID()),
        });
        return;
      }
      {
        json(
          res,
          401,
          { message: "Your session has ended.", code: "SIGNED_OUT" },
          { "Set-Cookie": clearCookie },
        );
        return;
      }
    case "POST /api/auth/logout": {
      json(res, 204, undefined, { "Set-Cookie": clearCookie });
      return;
    }
    case "POST /api/auth/reset/request": {
      json(res, 204);
      return;
    }
    case "POST /api/auth/reset/confirm": {
      const body = await readBody(req);
      if (body.token === "valid-token") json(res, 204);
      else json(res, 400, { message: "This reset link is not valid or has expired." });
      return;
    }
    case "GET /api/auth/me": {
      json(res, 200, { id: TEST_USER.id, email: TEST_USER.email, role: "ADMIN" });
      return;
    }
    default: {
      json(res, 500, { message: `Not mocked: ${route}` });
      return;
    }
  }
}

export function startMockApiServer(port: number): Promise<http.Server> {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => void handle(req, res));
    server.on("error", reject);
    server.listen(port, "127.0.0.1", () => resolve(server));
  });
}

export function stopMockApiServer(server: http.Server): Promise<void> {
  return new Promise((resolve) => server.close(() => resolve()));
}
