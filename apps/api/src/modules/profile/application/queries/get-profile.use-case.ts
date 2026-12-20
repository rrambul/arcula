import { Inject, Injectable, NotFoundException } from "@nestjs/common";
import {
  PROFILE_REPOSITORY,
  type IProfileRepository,
} from "../../domain/repositories/profile.repository.interface";

@Injectable()
export class GetProfileUseCase {
  constructor(
    @Inject(PROFILE_REPOSITORY)
    private readonly profiles: IProfileRepository,
  ) {}

  async execute(userId: string) {
    const profile = await this.profiles.findById(userId);

    if (!profile) {
      throw new NotFoundException("Profile not found");
    }

    return profile;
  }
}
