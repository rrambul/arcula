import { Inject, Injectable, NotFoundException } from "@nestjs/common";
import type { AuthUser } from "@arcula/shared-types";
import {
  USER_REPOSITORY,
  type IUserRepository,
} from "../../domain/repositories/user.repository.interface";

@Injectable()
export class GetMeUseCase {
  constructor(@Inject(USER_REPOSITORY) private readonly users: IUserRepository) {}

  async execute(userId: string): Promise<AuthUser> {
    const user = await this.users.findById(userId);
    if (!user) throw new NotFoundException("User not found");
    return user.toPublic();
  }
}
