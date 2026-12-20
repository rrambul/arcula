import { Injectable, OnModuleInit, OnModuleDestroy } from "@nestjs/common";
import { PrismaClient } from "@arcula/database";
import { PinoLogger } from "nestjs-pino";

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  constructor(private readonly logger: PinoLogger) {
    super({
      log:
        process.env.NODE_ENV === "production"
          ? [
              { emit: "event", level: "warn" },
              { emit: "event", level: "error" },
            ]
          : [
              { emit: "event", level: "query" },
              { emit: "event", level: "warn" },
              { emit: "event", level: "error" },
            ],
    });
    this.logger.setContext(PrismaService.name);
  }

  async onModuleInit() {
    this.$on("warn" as never, (e: { message: string }) => {
      this.logger.warn(e.message);
    });
    this.$on("error" as never, (e: { message: string }) => {
      this.logger.error(e.message);
    });
    await this.$connect();
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }
}
