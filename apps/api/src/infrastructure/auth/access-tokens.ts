import { Injectable } from "@nestjs/common";
import jwt from "jsonwebtoken";
import { AuthConfig } from "./auth-config";

const ISSUER = "arcula";
const AUDIENCE = "arcula";

export interface VerifiedAccessToken {
  userId: string;
  /** When it was signed, in ms. */
  issuedAt: number;
}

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
    // `ims`: the issue time in ms. The standard `iat` has whole seconds, which
    // would let a token issued just before a password change (in the same
    // second) outlive it.
    const token = jwt.sign({ ims: Date.now() }, this.config.secret, {
      algorithm: "HS256",
      subject: userId,
      issuer: ISSUER,
      audience: AUDIENCE,
      expiresIn,
    });
    return { token, expiresIn };
  }

  /** Who the token was issued to and when, or null for a bad or expired token. */
  verify(token: string): VerifiedAccessToken | null {
    try {
      const payload = jwt.verify(token, this.config.secret, {
        algorithms: ["HS256"],
        issuer: ISSUER,
        audience: AUDIENCE,
      });
      if (
        typeof payload === "string" ||
        typeof payload.sub !== "string" ||
        !payload.sub ||
        typeof payload.iat !== "number"
      ) {
        return null;
      }
      const ims: unknown = payload.ims;
      return {
        userId: payload.sub,
        issuedAt: typeof ims === "number" ? ims : payload.iat * 1000,
      };
    } catch {
      return null;
    }
  }
}
