import "./instrument";
import { NestFactory } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { ConfigService } from "@nestjs/config";
import { Logger } from "nestjs-pino";
import { AppModule } from "./app.module";
import { applyGlobalMiddleware, parseTrustProxyHops } from "./app.setup";

async function bootstrap() {
  // Disable the default body parser so applyGlobalMiddleware can raise the JSON
  // limit (receipt scans post a base64-encoded image of a few MB).
  // eslint-disable-next-line @typescript-eslint/no-unsafe-class-instance-assignment -- Nest declares its options bag as a class but takes a plain object
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    bufferLogs: true,
    bodyParser: false,
  });
  app.useLogger(app.get(Logger));

  const config = app.get(ConfigService);
  const corsOrigin = config.get<string>("API_CORS_ORIGIN", "http://localhost:3000");
  const origins = corsOrigin
    .split(",")
    .map((o) => o.trim())
    .filter((o) => o !== "*");

  applyGlobalMiddleware(app, origins, {
    trustProxyHops: parseTrustProxyHops(config.get<string>("TRUST_PROXY_HOPS")),
  });

  const port = config.get<number>("PORT") || config.get<number>("API_PORT", 3001);
  await app.listen(port, "0.0.0.0");
}

// Not awaited at the top level: a failed bootstrap becomes an unhandled rejection,
// which exits the process.
void bootstrap();
