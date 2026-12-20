import { Injectable } from "@nestjs/common";
import { PrismaUnitOfWork } from "../../../../infrastructure/unit-of-work/prisma-unit-of-work";
import type {
  CreateFeedbackData,
  IFeedbackRepository,
} from "../../domain/repositories/feedback.repository.interface";
import type { FeedbackEntity } from "../../domain/entities/feedback.entity";
import { FeedbackMapper } from "../mappers/feedback.mapper";

@Injectable()
export class PrismaFeedbackRepository implements IFeedbackRepository {
  constructor(private readonly uow: PrismaUnitOfWork) {}

  async create(data: CreateFeedbackData): Promise<FeedbackEntity> {
    const record = await this.uow.client.feedback.create({ data });
    return FeedbackMapper.toDomain(record);
  }
}
