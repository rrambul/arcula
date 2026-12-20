import type { AuthUser, UserRole } from "@arcula/shared-types";

export interface UserProps {
  id: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  disabledAt: Date | null;
  createdAt: Date;
}

export class UserEntity {
  constructor(private readonly props: UserProps) {}

  get id(): string {
    return this.props.id;
  }
  get email(): string {
    return this.props.email;
  }
  get passwordHash(): string {
    return this.props.passwordHash;
  }
  get role(): UserRole {
    return this.props.role;
  }
  get disabledAt(): Date | null {
    return this.props.disabledAt;
  }
  get createdAt(): Date {
    return this.props.createdAt;
  }
  get isDisabled(): boolean {
    return this.props.disabledAt !== null;
  }

  /** What the API may show about the user: never the password hash. */
  toPublic(): AuthUser {
    return { id: this.props.id, email: this.props.email, role: this.props.role };
  }
}
