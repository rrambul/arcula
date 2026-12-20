import type { FeedbackType } from "@arcula/shared-types";

export interface FeedbackProps {
  id: string;
  userId: string;
  type: FeedbackType;
  message: string;
  pageUrl: string | null;
  appVersion: string | null;
  userAgent: string | null;
  createdAt: Date;
}

export class FeedbackEntity {
  readonly id: string;
  readonly userId: string;
  readonly type: FeedbackType;
  readonly message: string;
  readonly pageUrl: string | null;
  readonly appVersion: string | null;
  readonly userAgent: string | null;
  readonly createdAt: Date;

  constructor(props: FeedbackProps) {
    this.id = props.id;
    this.userId = props.userId;
    this.type = props.type;
    this.message = props.message;
    this.pageUrl = props.pageUrl;
    this.appVersion = props.appVersion;
    this.userAgent = props.userAgent;
    this.createdAt = props.createdAt;
  }

  toPlain(): FeedbackProps {
    return {
      id: this.id,
      userId: this.userId,
      type: this.type,
      message: this.message,
      pageUrl: this.pageUrl,
      appVersion: this.appVersion,
      userAgent: this.userAgent,
      createdAt: this.createdAt,
    };
  }
}
