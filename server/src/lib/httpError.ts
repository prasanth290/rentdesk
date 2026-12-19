export class HttpError extends Error {
  status: number;
  /** Optional machine-readable reason, e.g. "plan_limit" or "read_only", so the app can offer the right next step. */
  code?: string;
  constructor(status: number, message: string, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}
