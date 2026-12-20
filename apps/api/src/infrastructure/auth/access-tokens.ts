import { Injectable } from "@nestjs/common";
import jwt from "jsonwebtoken";
import { AuthConfig } from "./auth-config";

const ISSUER = "arcula";
const AUDIENCE = "arcula";

export interface SignedAccessToken {
  token: string;
  /** Seconds until it expires. */
  expiresIn: number;
}

/**
 * Short-lived access tokens: HS256 JWTs signed with AUTH_SECRET. Verification
 * pins the algorithm, issuer and audience, so a token signed with "none" or a
 * different key, or minted for another purpose, never passes.
 */
@Injectable()
export class AccessTokens {
  constructor(private readonly config: AuthConfig) {}

  sign(userId: string): SignedAccessToken {
    const expiresIn = this.config.accessTokenTtlSeconds;
    const token = jwt.sign({}, this.config.secret, {
      algorithm: "HS256",
      subject: userId,
      issuer: ISSUER,
      audience: AUDIENCE,
      expiresIn,
    });
    return { token, expiresIn };
  }

  /** The user id the token was issued to, or null for a bad or expired token. */
  verify(token: string): string | null {
    try {
      const payload = jwt.verify(token, this.config.secret, {
        algorithms: ["HS256"],
        issuer: ISSUER,
        audience: AUDIENCE,
      });
      if (typeof payload === "string" || typeof payload.sub !== "string" || !payload.sub) {
        return null;
      }
      return payload.sub;
    } catch {
      return null;
    }
  }
}
