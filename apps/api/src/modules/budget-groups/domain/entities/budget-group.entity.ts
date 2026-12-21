import type { BudgetGroupSource } from "@arcula/shared-types";
import type { BudgetGroupWriteData } from "../repositories/budget-group.repository.interface";

export interface BudgetGroupProps {
  id: string;
  userId: string;
  name: string;
  icon: string | null;
  color: string | null;
  monthlyTarget: number;
  /** INVESTMENTS only: share of the month's income (0–100) that sets the target; null = use monthlyTarget. */
  incomePct: number | null;
  /** INVESTMENTS only: "meta estendida", an extra aporte wanted when the month has slack. */
  stretchTarget: number | null;
  sourceType: string;
  position: number;
  createdAt: Date;
  updatedAt: Date;
  categoryIds?: string[];
  investmentIds?: string[];
  fundIds?: string[];
}

export class BudgetGroupEntity {
  readonly id: string;
  readonly userId: string;
  private _name: string;
  private _icon: string | null;
  private _color: string | null;
  private _monthlyTarget: number;
  private _incomePct: number | null;
  private _stretchTarget: number | null;
  private _sourceType: string;
  private _position: number;
  readonly createdAt: Date;
  readonly updatedAt: Date;
  private _categoryIds: string[];
  private _investmentIds: string[];
  private _fundIds: string[];

  constructor(props: BudgetGroupProps) {
    this.id = props.id;
    this.userId = props.userId;
    this._name = props.name;
    this._icon = props.icon;
    this._color = props.color;
    this._monthlyTarget = props.monthlyTarget;
    this._incomePct = props.incomePct;
    this._stretchTarget = props.stretchTarget;
    this._sourceType = props.sourceType;
    this._position = props.position;
    this.createdAt = props.createdAt;
    this.updatedAt = props.updatedAt;
    this._categoryIds = props.categoryIds ?? [];
    this._investmentIds = props.investmentIds ?? [];
    this._fundIds = props.fundIds ?? [];
  }

  get name(): string {
    return this._name;
  }
  get icon(): string | null {
    return this._icon;
  }
  get color(): string | null {
    return this._color;
  }
  get monthlyTarget(): number {
    return this._monthlyTarget;
  }
  get incomePct(): number | null {
    return this._incomePct;
  }
  get stretchTarget(): number | null {
    return this._stretchTarget;
  }
  get sourceType(): string {
    return this._sourceType;
  }
  get position(): number {
    return this._position;
  }
  get categoryIds(): string[] {
    return this._categoryIds;
  }
  get investmentIds(): string[] {
    return this._investmentIds;
  }
  get fundIds(): string[] {
    return this._fundIds;
  }

  /**
   * `incomePct` ("20% da renda") and `stretchTarget` ("meta estendida") only
   * mean something on an INVESTMENTS budget: the allowance claims the resolved
   * floor off the top and reports stretch progress against what was invested.
   * On any other source they are silently stored as null rather than rejected,
   * so switching a group's source never leaves stale share-of-income state
   * behind and a client that always sends both fields doesn't have to special-case.
   */
  static incomeShareFor(
    sourceType: BudgetGroupSource | string,
    fields: { incomePct?: number | null; stretchTarget?: number | null },
  ): { incomePct: number | null; stretchTarget: number | null } {
    if (sourceType !== "INVESTMENTS") return { incomePct: null, stretchTarget: null };
    return {
      incomePct: fields.incomePct ?? null,
      stretchTarget: fields.stretchTarget ?? null,
    };
  }

  /** The patch an edit writes: only the fields it sent, plus the share rule. */
  edit(data: Partial<BudgetGroupWriteData>): Partial<BudgetGroupWriteData> {
    const patch: Partial<BudgetGroupWriteData> = {};
    if (data.name !== undefined) patch.name = data.name;
    if (data.icon !== undefined) patch.icon = data.icon;
    if (data.color !== undefined) patch.color = data.color;
    if (data.monthlyTarget !== undefined) patch.monthlyTarget = data.monthlyTarget;
    if (data.sourceType !== undefined) patch.sourceType = data.sourceType;

    // The share-of-income fields follow the *resulting* source. On an
    // INVESTMENTS group they are patched like any other field; on any other
    // source they are cleared — whether the request sent them or the group
    // is leaving INVESTMENTS with stale values behind.
    const resultingSource = data.sourceType ?? this.sourceType;
    if (resultingSource === "INVESTMENTS") {
      if (data.incomePct !== undefined) patch.incomePct = data.incomePct;
      if (data.stretchTarget !== undefined) patch.stretchTarget = data.stretchTarget;
    } else if (
      data.incomePct != null ||
      data.stretchTarget != null ||
      this.incomePct !== null ||
      this.stretchTarget !== null
    ) {
      Object.assign(patch, BudgetGroupEntity.incomeShareFor(resultingSource, data));
    }
    return patch;
  }

  update(
    props: Partial<
      Pick<
        BudgetGroupProps,
        | "name"
        | "icon"
        | "color"
        | "monthlyTarget"
        | "incomePct"
        | "stretchTarget"
        | "sourceType"
        | "position"
      >
    >,
  ): void {
    if (props.name !== undefined) this._name = props.name;
    if (props.icon !== undefined) this._icon = props.icon;
    if (props.color !== undefined) this._color = props.color;
    if (props.monthlyTarget !== undefined) this._monthlyTarget = props.monthlyTarget;
    if (props.incomePct !== undefined) this._incomePct = props.incomePct;
    if (props.stretchTarget !== undefined) this._stretchTarget = props.stretchTarget;
    if (props.sourceType !== undefined) this._sourceType = props.sourceType;
    if (props.position !== undefined) this._position = props.position;
  }

  toPlain(): BudgetGroupProps {
    return {
      id: this.id,
      userId: this.userId,
      name: this._name,
      icon: this._icon,
      color: this._color,
      monthlyTarget: this._monthlyTarget,
      incomePct: this._incomePct,
      stretchTarget: this._stretchTarget,
      sourceType: this._sourceType,
      position: this._position,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt,
      categoryIds: this._categoryIds,
      investmentIds: this._investmentIds,
      fundIds: this._fundIds,
    };
  }
}
