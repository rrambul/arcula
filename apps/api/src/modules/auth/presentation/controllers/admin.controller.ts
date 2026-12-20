import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from "@nestjs/common";
import type {
  CreatedInvite,
  InstanceSettingsInfo,
  InviteInfo,
  ManagedUser,
  ResetLink,
} from "@arcula/shared-types";
import {
  createInviteSchema,
  updateInstanceSettingsSchema,
  updateManagedUserSchema,
  type CreateInviteInput,
  type UpdateInstanceSettingsInput,
  type UpdateManagedUserInput,
} from "@arcula/shared-validators";
import { AdminOnly } from "../../../../infrastructure/auth/admin-only.decorator";
import { CurrentUserId } from "../../../../infrastructure/auth/current-user.decorator";
import { ZodValidationPipe } from "../../../../infrastructure/pipes/zod-validation.pipe";
import { ListUsersUseCase } from "../../application/admin/list-users.use-case";
import { UpdateUserUseCase } from "../../application/admin/update-user.use-case";
import { DeleteUserUseCase } from "../../application/admin/delete-user.use-case";
import { CreateResetLinkUseCase } from "../../application/admin/create-reset-link.use-case";
import { InvitesUseCase } from "../../application/admin/invites.use-case";
import { InstanceSettingsUseCase } from "../../application/admin/instance-settings.use-case";

/** The install's administration: users, invites and sign-up. Admins only. */
@AdminOnly()
@Controller("admin")
export class AdminController {
  constructor(
    private readonly listUsers: ListUsersUseCase,
    private readonly updateUser: UpdateUserUseCase,
    private readonly deleteUser: DeleteUserUseCase,
    private readonly createResetLink: CreateResetLinkUseCase,
    private readonly invites: InvitesUseCase,
    private readonly settings: InstanceSettingsUseCase,
  ) {}

  @Get("users")
  users(): Promise<ManagedUser[]> {
    return this.listUsers.execute();
  }

  @Patch("users/:id")
  update(
    @CurrentUserId() adminId: string,
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(updateManagedUserSchema)) body: UpdateManagedUserInput,
  ): Promise<ManagedUser> {
    return this.updateUser.execute(adminId, id, body);
  }

  @Delete("users/:id")
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@CurrentUserId() adminId: string, @Param("id", ParseUUIDPipe) id: string): Promise<void> {
    return this.deleteUser.execute(adminId, id);
  }

  @Post("users/:id/reset-link")
  resetLink(
    @CurrentUserId() adminId: string,
    @Param("id", ParseUUIDPipe) id: string,
  ): Promise<ResetLink> {
    return this.createResetLink.execute(adminId, id);
  }

  @Get("invites")
  listInvites(): Promise<InviteInfo[]> {
    return this.invites.list();
  }

  @Post("invites")
  createInvite(
    @CurrentUserId() adminId: string,
    @Body(new ZodValidationPipe(createInviteSchema)) body: CreateInviteInput,
  ): Promise<CreatedInvite> {
    return this.invites.create(adminId, body);
  }

  @Delete("invites/:id")
  @HttpCode(HttpStatus.NO_CONTENT)
  deleteInvite(@Param("id", ParseUUIDPipe) id: string): Promise<void> {
    return this.invites.delete(id);
  }

  @Get("settings")
  getSettings(): Promise<InstanceSettingsInfo> {
    return this.settings.get();
  }

  @Patch("settings")
  updateSettings(
    @Body(new ZodValidationPipe(updateInstanceSettingsSchema)) body: UpdateInstanceSettingsInput,
  ): Promise<InstanceSettingsInfo> {
    return this.settings.update(body);
  }
}
