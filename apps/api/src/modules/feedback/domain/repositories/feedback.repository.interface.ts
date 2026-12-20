import type { FeedbackEntity } from "../entities/feedback.entity";
import type { FeedbackType } from "@arcula/shared-types";

export interface CreateFeedbackData {
  userId: string;
  type: FeedbackType;
  message: string;
  pageUrl: string | null;
  appVersion: string | null;
  userAgent: string | null;
}

export interface IFeedbackRepository {
  create(data: CreateFeedbackData): Promise<FeedbackEntity>;
}

export const FEEDBACK_REPOSITORY = Symbol("IFeedbackRepository");
