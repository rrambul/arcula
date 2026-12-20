import { Controller, Get, Patch, Delete, Body, HttpCode, HttpStatus } from "@nestjs/common";
import { CurrentUserId } from "../../../../infrastructure/auth/current-user.decorator";
import { ZodValidationPipe } from "../../../../infrastructure/pipes/zod-validation.pipe";
import { updateProfileSchema, type UpdateProfileInput } from "@arcula/shared-validators";
import { GetProfileUseCase } from "../../application/queries/get-profile.use-case";
import { UpdateProfileUseCase } from "../../application/commands/update-profile.use-case";
import { DeleteAccountUseCase } from "../../application/commands/delete-account.use-case";
import { ExportDataUseCase } from "../../application/queries/export-data.use-case";

@Controller("profile")
export class ProfileController {
  constructor(
    private readonly getProfile: GetProfileUseCase,
    private readonly updateProfile: UpdateProfileUseCase,
    private readonly deleteAccount: DeleteAccountUseCase,
    private readonly exportData: ExportDataUseCase,
  ) {}

  @Get()
  findOne(@CurrentUserId() userId: string) {
    return this.getProfile.execute(userId);
  }

  @Patch()
  update(
    @CurrentUserId() userId: string,
    @Body(new ZodValidationPipe(updateProfileSchema)) body: UpdateProfileInput,
  ) {
    return this.updateProfile.execute(userId, body);
  }

  @Delete()
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@CurrentUserId() userId: string) {
    return this.deleteAccount.execute(userId);
  }

  @Get("export")
  export(@CurrentUserId() userId: string) {
    return this.exportData.execute(userId);
  }
}
