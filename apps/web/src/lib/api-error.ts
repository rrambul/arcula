export class ApiError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number,
    public readonly requestId: string | null,
    public readonly errors?: Record<string, string[]>,
    /** The API's machine-readable reason, when it sent one (e.g. "SIGNED_OUT"). */
    public readonly code?: string,
  ) {
    super(message);
    this.name = "ApiError";
  }

  get isValidation() {
    return this.statusCode === 400 && !!this.errors;
  }

  get isUnauthorized() {
    return this.statusCode === 401;
  }

  get isNotFound() {
    return this.statusCode === 404;
  }

  get isServer() {
    return this.statusCode >= 500;
  }
}

/** The error body the API sends (Nest's shape); any field may be missing. */
interface ErrorBody {
  message?: string | string[];
  errors?: Record<string, string[]>;
  code?: unknown;
}

/** Turns a failed response into an ApiError, keeping the request id for support. */
export async function toApiError(response: Response): Promise<ApiError> {
  const requestId = response.headers.get("x-request-id");
  const body = (await response.json().catch(() => ({}))) as ErrorBody;
  const message = Array.isArray(body.message)
    ? body.message.join(", ")
    : (body.message ?? `HTTP ${response.status}`);
  const code = typeof body.code === "string" ? body.code : undefined;
  return new ApiError(message, response.status, requestId, body.errors, code);
}
