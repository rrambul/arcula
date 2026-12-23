import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Injectable,
} from "@nestjs/common";
import type { Request, Response } from "express";
import { PinoLogger } from "nestjs-pino";
import * as Sentry from "@sentry/nestjs";
import { DomainRuleViolation } from "../../shared/domain/domain-rule-violation";
import { isTransientDatabaseError } from "../prisma/transient-error";
import { SERVER_BUSY_MESSAGE, ServerBusyException } from "./server-busy.exception";

/** Seconds a client should wait before it retries after a 503 from a busy database. */
const RETRY_AFTER_SECONDS = 2;

@Injectable()
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  constructor(private readonly logger: PinoLogger) {
    this.logger.setContext(AllExceptionsFilter.name);
  }

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    // pino-http sets `id`, but an error raised before its middleware ran has none.
    const request: Partial<Pick<Request, "id">> = ctx.getRequest<Request>();
    const response = ctx.getResponse<Response>();

    let status: number = HttpStatus.INTERNAL_SERVER_ERROR;
    let message: string | string[] = "Internal server error";
    let errors: Record<string, string[]> | undefined;
    // A machine-readable reason a client may act on (e.g. "SIGNED_OUT").
    let code: string | undefined;

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      // `unknown`, not Nest's `string | object`: a subclass can hand it anything, null included.
      const exceptionResponse: unknown = exception.getResponse();

      if (typeof exceptionResponse === "string") {
        message = exceptionResponse;
      } else if (typeof exceptionResponse === "object" && exceptionResponse !== null) {
        const resp = exceptionResponse as Record<string, unknown>;
        if (resp.message) {
          message = resp.message as string | string[];
        }
        if (resp.errors) {
          errors = resp.errors as Record<string, string[]>;
        }
        if (typeof resp.code === "string") {
          code = resp.code;
        }
      }
      // A use case that gave up on a slow server: retry like a busy database.
      if (exception instanceof ServerBusyException) {
        response.setHeader("Retry-After", String(RETRY_AFTER_SECONDS));
      }
    } else if (exception instanceof DomainRuleViolation) {
      // An entity refused the change (ADR 0007): the request asked for
      // something the rules forbid, which is the client's to fix.
      status = HttpStatus.BAD_REQUEST;
      message = exception.message;
    } else if (isTransientDatabaseError(exception)) {
      // The database was busy or out of reach (a transaction past its timeout
      // on an overloaded server, a full pool). What the request did is unknown,
      // but the same request a moment later usually works and is safe to send
      // again. 503 tells the client to retry.
      this.logger.error({ err: describeError(exception) }, "Database busy or unreachable");
      Sentry.captureException(exception);
      status = HttpStatus.SERVICE_UNAVAILABLE;
      message = SERVER_BUSY_MESSAGE;
      response.setHeader("Retry-After", String(RETRY_AFTER_SECONDS));
    } else {
      // Log a trimmed shape rather than the raw object: Prisma (and other
      // client) errors carry the query arguments — i.e. user data — on the
      // instance, and pino would serialize all of it.
      this.logger.error({ err: describeError(exception) }, "Unhandled exception");
      Sentry.captureException(exception);
    }

    if (status >= 500 && exception instanceof HttpException) {
      Sentry.captureException(exception);
    }

    // A status Nest has no name for (e.g. 299) has no reverse mapping.
    const statusName: string | undefined = HttpStatus[status];
    const statusText = statusName?.replace(/_/g, " ") ?? "Error";

    response.status(status).json({
      statusCode: status,
      error: statusText
        .split(" ")
        .map((w) => w.charAt(0) + w.slice(1).toLowerCase())
        .join(" "),
      message,
      ...(errors && { errors }),
      ...(code && { code }),
      requestId: request.id ?? null,
      timestamp: new Date().toISOString(),
    });
  }
}

export interface ErrorSummary {
  name: string;
  message: string;
  code?: string;
  stack?: string;
}

/** The safe-to-log subset of an unknown thrown value. */
export function describeError(exception: unknown): ErrorSummary {
  if (exception instanceof Error) {
    const code = (exception as Error & { code?: unknown }).code;
    return {
      name: exception.name,
      message: exception.message,
      ...(typeof code === "string" || typeof code === "number" ? { code: String(code) } : {}),
      ...(exception.stack ? { stack: exception.stack } : {}),
    };
  }
  if (typeof exception === "object" && exception !== null) {
    const obj = exception as Record<string, unknown>;
    return {
      name: typeof obj.name === "string" ? obj.name : "NonError",
      message: typeof obj.message === "string" ? obj.message : "Non-Error thrown",
      ...(typeof obj.code === "string" ? { code: obj.code } : {}),
    };
  }
  return { name: "NonError", message: String(exception) };
}
