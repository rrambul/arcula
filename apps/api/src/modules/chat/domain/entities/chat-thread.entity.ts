export interface ChatMessageProps {
  id: string;
  userId: string;
  threadId: string;
  role: "USER" | "ASSISTANT";
  content: string;
  createdAt: Date;
}

export class ChatMessageEntity {
  constructor(private readonly props: ChatMessageProps) {}

  get id() {
    return this.props.id;
  }
  get userId() {
    return this.props.userId;
  }
  get threadId() {
    return this.props.threadId;
  }
  get role() {
    return this.props.role;
  }
  get content() {
    return this.props.content;
  }
  get createdAt() {
    return this.props.createdAt;
  }

  toPlain(): ChatMessageProps {
    return { ...this.props };
  }
}

export interface ChatThreadProps {
  id: string;
  userId: string;
  title: string;
  messageCount: number;
  lastMessage: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export class ChatThreadEntity {
  constructor(
    private readonly props: ChatThreadProps,
    private readonly messagesList: ChatMessageEntity[] = [],
  ) {}

  get id() {
    return this.props.id;
  }
  get userId() {
    return this.props.userId;
  }
  get title() {
    return this.props.title;
  }
  get messageCount() {
    return this.props.messageCount;
  }
  get lastMessage() {
    return this.props.lastMessage;
  }
  get createdAt() {
    return this.props.createdAt;
  }
  get updatedAt() {
    return this.props.updatedAt;
  }
  get messages() {
    return this.messagesList;
  }

  toPlain(): ChatThreadProps {
    return { ...this.props };
  }
}
