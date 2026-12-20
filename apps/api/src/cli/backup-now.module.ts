import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { LoggingModule } from "../infrastructure/logging/logging.module";
import { PrismaModule } from "../infrastructure/prisma/prisma.module";
import { BackupService } from "../modules/backup/backup.service";

/** Only what a snapshot needs: no HTTP server, no cron jobs. */
@Module({
  imports: [ConfigModule.forRoot({ isGlobal: true }), LoggingModule, PrismaModule],
  providers: [BackupService],
})
export class BackupNowCliModule {}
