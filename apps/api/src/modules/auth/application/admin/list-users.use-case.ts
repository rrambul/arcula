import { Inject, Injectable } from "@nestjs/common";
import type { ManagedUser } from "@arcula/shared-types";
import {
  USER_REPOSITORY,
  type IUserRepository,
} from "../../domain/repositories/user.repository.interface";
import { toManagedUser } from "./to-managed-user";

@Injectable()
export class ListUsersUseCase {
  constructor(@Inject(USER_REPOSITORY) private readonly users: IUserRepository) {}

  async execute(): Promise<ManagedUser[]> {
    return (await this.users.list()).map(toManagedUser);
  }
}
