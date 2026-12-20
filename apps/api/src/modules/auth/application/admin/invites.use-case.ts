import { Inject, Injectable, NotFoundException } from "@nestjs/common";
import type { CreatedInvite, InviteInfo } from "@arcula/shared-types";
import type { CreateInviteInput } from "@arcula/shared-validators";
import { AuthConfig } from "../../../../infrastructure/auth/auth-config";
import {
  INVITE_REPOSITORY,
  type IInviteRepository,
} from "../../domain/repositories/invite.repository.interface";
import { hashToken, newOpaqueToken } from "../tokens";
import { toInviteInfo } from "./to-managed-user";

export const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000;

/** Invite links: single use, seven days, optionally locked to one email. */
@Injectable()
export class InvitesUseCase {
  constructor(
    @Inject(INVITE_REPOSITORY) private readonly invites: IInviteRepository,
    private readonly config: AuthConfig,
  ) {}

  async list(): Promise<InviteInfo[]> {
    return (await this.invites.listPending(new Date())).map(toInviteInfo);
  }

  /** The link holds the only copy of the token: the database keeps its hash. */
  async create(adminId: string, input: CreateInviteInput): Promise<CreatedInvite> {
    const token = newOpaqueToken();
    const invite = await this.invites.create({
      email: input.email ?? null,
      tokenHash: hashToken(token),
      role: input.role,
      expiresAt: new Date(Date.now() + INVITE_TTL_MS),
      createdById: adminId,
    });
    return { ...toInviteInfo(invite), url: `${this.config.appUrl}/invite/${token}` };
  }

  async delete(id: string): Promise<void> {
    if (!(await this.invites.delete(id))) throw new NotFoundException("Invite not found");
  }
}
