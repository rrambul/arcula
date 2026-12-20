export interface DriveMonthSheetProps {
  id: string;
  userId: string;
  connectionId: string;
  /** YYYY-MM */
  month: string;
  spreadsheetId: string;
  /** Fingerprint of the rows the sheet was last written from (see `monthFingerprint`). */
  fingerprint: string;
  syncedAt: Date;
}

export class DriveMonthSheetEntity {
  constructor(private readonly props: DriveMonthSheetProps) {}

  get id() {
    return this.props.id;
  }
  get userId() {
    return this.props.userId;
  }
  get connectionId() {
    return this.props.connectionId;
  }
  get month() {
    return this.props.month;
  }
  get spreadsheetId() {
    return this.props.spreadsheetId;
  }
  get fingerprint() {
    return this.props.fingerprint;
  }
  get syncedAt() {
    return this.props.syncedAt;
  }

  toPlain(): DriveMonthSheetProps {
    return { ...this.props };
  }
}
