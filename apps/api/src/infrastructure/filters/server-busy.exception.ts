import { ServiceUnavailableException } from "@nestjs/common";

/** The message of every 503 that asks the client to try again (see `AllExceptionsFilter`). */
export const SERVER_BUSY_MESSAGE = "The server is busy. Try again in a moment.";

/**
 * A use case gave up because the server is too slow right now, and changed
 * nothing. The answer is the same as for a busy database: 503 with
 * `Retry-After`, so the client asks again a moment later.
 */
export class ServerBusyException extends ServiceUnavailableException {
  constructor() {
    super({ message: SERVER_BUSY_MESSAGE, code: "SERVER_BUSY" });
  }
}
