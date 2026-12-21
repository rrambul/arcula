import { Inject, Injectable, NotFoundException } from "@nestjs/common";
import type { UpdateProfileInput } from "@arcula/shared-validators";
import {
  PROFILE_REPOSITORY,
  type IProfileRepository,
} from "../../domain/repositories/profile.repository.interface";

@Injectable()
export class UpdateProfileUseCase {
  constructor(
    @Inject(PROFILE_REPOSITORY)
    private readonly profiles: IProfileRepository,
  ) {}

  async execute(userId: string, data: UpdateProfileInput) {
    const profile = await this.profiles.findById(userId);

    if (!profile) {
      throw new NotFoundException("Profile not found");
    }

    const updated = await this.profiles.update(userId, data);
    if (!updated) throw new NotFoundException("Profile not found");
    return updated;
  }
}
