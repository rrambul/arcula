import { Module } from "@nestjs/common";
import { ProfileController } from "./presentation/controllers/profile.controller";
import { GetProfileUseCase } from "./application/queries/get-profile.use-case";
import { UpdateProfileUseCase } from "./application/commands/update-profile.use-case";
import { DeleteAccountUseCase } from "./application/commands/delete-account.use-case";
import { CompletePendingDeletionsUseCase } from "./application/commands/complete-pending-deletions.use-case";
import { ExportDataUseCase } from "./application/queries/export-data.use-case";
import { PROFILE_REPOSITORY } from "./domain/repositories/profile.repository.interface";
import { AUTH_USERS } from "./domain/repositories/auth-users.interface";
import { PrismaProfileRepository } from "./infrastructure/repositories/prisma-profile.repository";
import { SupabaseAuthUsers } from "./infrastructure/services/supabase-auth-users";
import { UnitOfWorkModule } from "../../infrastructure/unit-of-work/unit-of-work.module";
import { GoogleDriveModule } from "../google-drive/google-drive.module";

@Module({
  imports: [UnitOfWorkModule, GoogleDriveModule],
  controllers: [ProfileController],
  providers: [
    { provide: PROFILE_REPOSITORY, useClass: PrismaProfileRepository },
    { provide: AUTH_USERS, useClass: SupabaseAuthUsers },
    GetProfileUseCase,
    UpdateProfileUseCase,
    DeleteAccountUseCase,
    CompletePendingDeletionsUseCase,
    ExportDataUseCase,
  ],
})
export class ProfileModule {}
