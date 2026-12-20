import http from "http";

const TEST_USER_ID = "00000000-0000-0000-0000-000000000001";
const TEST_USER_EMAIL = "test@example.com";

function base64url(data: string): string {
  return Buffer.from(data).toString("base64url");
}

function createJwt(userId: string, email: string): string {
  const header = base64url(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const now = Math.floor(Date.now() / 1000);
  const payload = base64url(
    JSON.stringify({
      aud: "authenticated",
      exp: now + 86400,
      iat: now,
      iss: "http://127.0.0.1:54321/auth/v1",
      sub: userId,
      email,
      role: "authenticated",
      session_id: "00000000-0000-0000-0000-000000000002",
      app_metadata: { provider: "email", providers: ["email"] },
      user_metadata: {},
    }),
  );
  const signature = base64url("mock-signature");
  return `${header}.${payload}.${signature}`;
}

function userResponse(userId: string, email: string) {
  return {
    id: userId,
    aud: "authenticated",
    role: "authenticated",
    email,
    email_confirmed_at: new Date().toISOString(),
    phone: "",
    confirmed_at: new Date().toISOString(),
    last_sign_in_at: new Date().toISOString(),
    app_metadata: { provider: "email", providers: ["email"] },
    user_metadata: {},
    identities: [
      {
        id: userId,
        user_id: userId,
        identity_data: { email, sub: userId },
        provider: "email",
        last_sign_in_at: new Date().toISOString(),
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      },
    ],
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };
}

function sessionResponse(userId: string, email: string) {
  return {
    access_token: createJwt(userId, email),
    token_type: "bearer",
    expires_in: 86400,
    expires_at: Math.floor(Date.now() / 1000) + 86400,
    refresh_token: `mock-refresh-token-${Date.now()}`,
    user: userResponse(userId, email),
  };
}

function json(res: http.ServerResponse, status: number, body: unknown) {
  res.writeHead(status, { "Content-Type": "application/json" });
  res.end(JSON.stringify(body));
}

function readBody(req: http.IncomingMessage): Promise<string> {
  return new Promise((resolve) => {
    let data = "";
    req.on("data", (chunk: Buffer) => (data += chunk.toString()));
    req.on("end", () => resolve(data));
  });
}

export function startMockSupabaseServer(port: number = 54321): Promise<http.Server> {
  return new Promise((resolve, reject) => {
    const handleRequest = async (req: http.IncomingMessage, res: http.ServerResponse) => {
      res.setHeader("Access-Control-Allow-Origin", "*");
      res.setHeader("Access-Control-Allow-Methods", "GET,POST,PUT,DELETE,OPTIONS");
      res.setHeader("Access-Control-Allow-Headers", "*");

      if (req.method === "OPTIONS") {
        res.writeHead(200);
        res.end();
        return;
      }

      const url = new URL(req.url!, `http://localhost:${port}`);
      const path = url.pathname;

      // POST /auth/v1/signup
      if (path === "/auth/v1/signup" && req.method === "POST") {
        const body = JSON.parse(await readBody(req));
        const email = body.email || TEST_USER_EMAIL;
        json(res, 200, sessionResponse(TEST_USER_ID, email));
        return;
      }

      // POST /auth/v1/token (sign-in or refresh)
      if (path === "/auth/v1/token" && req.method === "POST") {
        const body = JSON.parse(await readBody(req));
        const grantType = url.searchParams.get("grant_type");

        if (grantType === "password") {
          const email = body.email || "";
          const password = body.password || "";
          if (email === TEST_USER_EMAIL && password === "testpassword123") {
            json(res, 200, sessionResponse(TEST_USER_ID, email));
            return;
          }
          json(res, 400, {
            error: "invalid_grant",
            error_description: "Invalid login credentials",
          });
          return;
        }

        json(res, 200, sessionResponse(TEST_USER_ID, body.email || TEST_USER_EMAIL));
        return;
      }

      // GET /auth/v1/user
      if (path === "/auth/v1/user" && req.method === "GET") {
        const auth = req.headers.authorization;
        if (auth?.startsWith("Bearer ")) {
          json(res, 200, userResponse(TEST_USER_ID, TEST_USER_EMAIL));
          return;
        }
        json(res, 401, {
          code: 401,
          msg: "Invalid token",
          message: "Invalid token",
        });
        return;
      }

      // PUT /auth/v1/user (update user)
      if (path === "/auth/v1/user" && req.method === "PUT") {
        json(res, 200, userResponse(TEST_USER_ID, TEST_USER_EMAIL));
        return;
      }

      // POST /auth/v1/logout
      if (path === "/auth/v1/logout") {
        json(res, 200, {});
        return;
      }

      // GET /auth/v1/settings (GoTrue config)
      if (path === "/auth/v1/settings") {
        json(res, 200, {
          external: {
            apple: false,
            azure: false,
            bitbucket: false,
            discord: false,
            facebook: false,
            github: false,
            gitlab: false,
            google: false,
            keycloak: false,
            linkedin: false,
            notion: false,
            slack: false,
            spotify: false,
            twitch: false,
            twitter: false,
            workos: false,
          },
          disable_signup: false,
          autoconfirm: true,
        });
        return;
      }

      // REST /rest/v1/* (PostgREST — not needed for auth, return empty)
      if (path.startsWith("/rest/v1/")) {
        json(res, 200, []);
        return;
      }

      // Fallback
      json(res, 200, {});
    };

    const server = http.createServer((req, res) => {
      void handleRequest(req, res);
    });

    server.on("error", reject);
    server.listen(port, "127.0.0.1", () => {
      console.log(`✓ Mock Supabase server running on http://127.0.0.1:${port}`);
      resolve(server);
    });
  });
}

export function stopMockSupabaseServer(server: http.Server): Promise<void> {
  return new Promise((resolve) => {
    server.close(() => resolve());
  });
}
