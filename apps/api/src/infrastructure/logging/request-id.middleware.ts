import { Injectable, NestMiddleware } from "@nestjs/common";
import { randomUUID } from "crypto";
import type { Request, Response, NextFunction } from "express";

/**
 * A client-supplied id is echoed into logs, Sentry and the response header, so
 * it is only honoured when it looks like an id: short and free of whitespace,
 * control characters or anything that could forge a log line.
 */
const REQUEST_ID_PATTERN = /^[A-Za-z0-9._-]{1,64}$/;

export function resolveRequestId(header: unknown): string {
  if (typeof header === "string" && REQUEST_ID_PATTERN.test(header)) {
    return header;
  }
  return randomUUID();
}

@Injectable()
export class RequestIdMiddleware implements NestMiddleware {
  use(req: Request, res: Response, next: NextFunction) {
    const requestId = resolveRequestId(req.headers["x-request-id"]);
    req.id = requestId;
    res.setHeader("x-request-id", requestId);
    next();
  }
}
