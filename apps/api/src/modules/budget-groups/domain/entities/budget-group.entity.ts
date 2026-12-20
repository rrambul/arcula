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
