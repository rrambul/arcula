export type AssistantMemoryKindValue = "GOAL" | "PREFERENCE" | "FACT" | "CONSTRAINT";

export interface AssistantMemoryProps {
  id: string;
  userId: string;
  kind: AssistantMemoryKindValue;
  content: string;
  sourceThreadId: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export class AssistantMemoryEntity {
  constructor(private readonly props: AssistantMemoryProps) {}

  get id() {
    return this.props.id;
  }
  get userId() {
    return this.props.userId;
  }
  get kind() {
    return this.props.kind;
  }
  get content() {
    return this.props.content;
  }
  get sourceThreadId() {
    return this.props.sourceThreadId;
  }
  get createdAt() {
    return this.props.createdAt;
  }
  get updatedAt() {
    return this.props.updatedAt;
  }

  toPlain(): AssistantMemoryProps {
    return { ...this.props };
  }
}
