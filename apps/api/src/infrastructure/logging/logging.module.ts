import { Global, MiddlewareConsumer, Module, NestModule } from "@nestjs/common";
import { APP_FILTER } from "@nestjs/core";
import { LoggerModule } from "nestjs-pino";
import { ConfigModule, ConfigService } from "@nestjs/config";
import type { IncomingMessage } from "http";
import { RequestIdMiddleware } from "./request-id.middleware";
import { AllExceptionsFilter } from "../filters/all-exceptions.filter";

@Global()
@Module({
  imports: [
    LoggerModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        pinoHttp: {
          genReqId: (req) => {
            // RequestIdMiddleware sets it; a request that skipped the middleware has none.
            const request: Partial<Pick<IncomingMessage, "id">> = req;
            return request.id ?? "";
          },
          level: config.get("NODE_ENV") === "production" ? "info" : "debug",
          transport:
            config.get("NODE_ENV") !== "production"
              ? { target: "pino-pretty", options: { colorize: true } }
              : undefined,
          redact: [
            "req.headers.authorization",
            "req.headers.cookie",
            'req.headers["x-supabase-auth"]',
            'res.headers["set-cookie"]',
          ],
        },
      }),
    }),
  ],
  providers: [
    {
      provide: APP_FILTER,
      useClass: AllExceptionsFilter,
    },
  ],
})
export class LoggingModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(RequestIdMiddleware).forRoutes("*");
  }
}
