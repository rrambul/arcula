import type { CategoryType } from "@arcula/shared-types";

export interface CategoryProps {
  id: string;
  userId: string;
  budgetGroupId: string | null;
  name: string;
  type: CategoryType;
  icon: string | null;
  color: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export class CategoryEntity {
  readonly id: string;
  readonly userId: string;
  readonly budgetGroupId: string | null;
  private _name: string;
  private _type: CategoryType;
  private _icon: string | null;
  private _color: string | null;
  readonly createdAt: Date;
  readonly updatedAt: Date;

  constructor(props: CategoryProps) {
    this.id = props.id;
    this.userId = props.userId;
    this.budgetGroupId = props.budgetGroupId;
    this._name = props.name;
    this._type = props.type;
    this._icon = props.icon;
    this._color = props.color;
    this.createdAt = props.createdAt;
    this.updatedAt = props.updatedAt;
  }

  get name(): string {
    return this._name;
  }

  get type(): CategoryType {
    return this._type;
  }

  get icon(): string | null {
    return this._icon;
  }

  get color(): string | null {
    return this._color;
  }

  update(props: Partial<Pick<CategoryProps, "name" | "type" | "icon" | "color">>): void {
    if (props.name !== undefined) this._name = props.name;
    if (props.type !== undefined) this._type = props.type;
    if (props.icon !== undefined) this._icon = props.icon;
    if (props.color !== undefined) this._color = props.color;
  }

  toPlain(): CategoryProps {
    return {
      id: this.id,
      userId: this.userId,
      budgetGroupId: this.budgetGroupId,
      name: this._name,
      type: this._type,
      icon: this._icon,
      color: this._color,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt,
    };
  }
}
