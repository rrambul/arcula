import type { Feedback as PrismaFeedback } from "@arcula/database";
import { FeedbackEntity } from "../../domain/entities/feedback.entity";
import { FEEDBACK_TYPE_FROM_DB } from "../../../../infrastructure/prisma/enum-mapping";

export const FeedbackMapper = {
  toDomain: (raw: PrismaFeedback): FeedbackEntity => {
    return new FeedbackEntity({
      id: raw.id,
      userId: raw.userId,
      type: FEEDBACK_TYPE_FROM_DB[raw.type],
      message: raw.message,
      pageUrl: raw.pageUrl,
      appVersion: raw.appVersion,
      userAgent: raw.userAgent,
      createdAt: raw.createdAt,
    });
  },
};
