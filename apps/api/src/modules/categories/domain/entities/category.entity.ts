import { CategoryType } from "@arcula/shared-types";
import { isSystemCategory } from "@arcula/shared-utils";
import { DomainRuleViolation } from "../../../../shared/domain/domain-rule-violation";

/** What an edit of a category asks for; a field left out is not changed. */
export interface CategoryEdit {
  name?: string;
  type?: CategoryType;
  icon?: string | null;
  color?: string | null;
}

/** The fields an edit writes. */
export interface CategoryPatch {
  name?: string;
  type?: CategoryType;
  icon?: string;
  color?: string;
  budgetGroupId?: null;
  /** A rename makes a starter category the user's own: its name stops following the language. */
  starterKey?: null;
}

export interface CategoryProps {
  id: string;
  userId: string;
  budgetGroupId: string | null;
  name: string;
  type: CategoryType;
  icon: string | null;
  color: string | null;
  /** The starter this was seeded as (see `starterCategoryName`); null once renamed or for the user's own. */
  starterKey?: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export class CategoryEntity {
  readonly id: string;
  readonly userId: string;
  readonly budgetGroupId: string | null;
  readonly starterKey: string | null;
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
    this.starterKey = props.starterKey ?? null;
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

  /**
   * The patch an edit writes. A null icon or color is not written: the current
   * one stays.
   */
  edit(input: CategoryEdit): CategoryPatch {
    // The ledger finds its own categories ("Investimentos", "Cofrinhos", …) by
    // name and type: renamed, one would be lost and a duplicate created on the
    // next aporte. Their icon and color stay editable.
    const locked = isSystemCategory(this);
    const type = locked ? undefined : input.type;
    // Only expense categories feed a spending budget: one that becomes income
    // leaves its budget instead of sitting in it with nothing to count.
    const leavesBudget =
      type === CategoryType.RECEIVABLE &&
      this.type !== CategoryType.RECEIVABLE &&
      this.budgetGroupId !== null;

    const name = locked ? undefined : input.name;
    // A starter renamed is the user's own from then on: its name no longer
    // follows the language. The same name sent back (an edit of the icon) is
    // no rename.
    const renamesStarter = this.starterKey !== null && name !== undefined && name !== this._name;

    return {
      name,
      type,
      icon: input.icon ?? undefined,
      color: input.color ?? undefined,
      ...(leavesBudget && { budgetGroupId: null }),
      ...(renamesStarter && { starterKey: null }),
    };
  }

  /** Refuses `moveTo` as the category to take this one's transactions when it is this one. */
  assertMoveTargetId(moveTo: string): void {
    if (moveTo === this.id) {
      throw new DomainRuleViolation("Choose another category to move the transactions to");
    }
  }

  /**
   * Refuses to move this category's transactions to `target` unless it is
   * another category of the same type: an expense can't be filed as income.
   */
  assertCanMoveTransactionsTo(target: CategoryEntity): void {
    this.assertMoveTargetId(target.id);
    if (target.type !== this.type) {
      throw new DomainRuleViolation("Transactions can only move to a category of the same type");
    }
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
      starterKey: this.starterKey,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt,
    };
  }
}
