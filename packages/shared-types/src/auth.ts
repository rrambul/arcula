import type { SignupMode, UserRole } from "./enums";

/** The signed-in user, as the API reports it. */
export interface AuthUser {
  id: string;
  email: string;
  role: UserRole;
}

/** What setup, sign-up, login and refresh answer. The refresh token travels in an httpOnly cookie. */
export interface AuthSession {
  accessToken: string;
  /** Seconds until the access token expires. */
  expiresIn: number;
  user: AuthUser;
}

/** Public facts the sign-in pages need before anyone is signed in. */
export interface AuthStatus {
  /** True until the first account exists: the app then opens /setup. */
  needsSetup: boolean;
  /** Anyone can sign up without an invite. */
  signupOpen: boolean;
  /** The server can send email, so "forgot password" mails a link. */
  emailEnabled: boolean;
}

/** One signed-in device or browser. */
export interface SessionInfo {
  /** The session's family id; revoking it signs that device out. */
  id: string;
  userAgent: string | null;
  /** When the session last refreshed its token. */
  lastActiveAt: string;
  current: boolean;
}

/** A user as the admin's Users page lists them. */
export interface ManagedUser {
  id: string;
  email: string;
  displayName: string;
  role: UserRole;
  disabledAt: string | null;
  createdAt: string;
}

/** An unused invite link. The token itself is shown once, when the invite is made. */
export interface InviteInfo {
  id: string;
  email: string | null;
  role: UserRole;
  expiresAt: string;
  createdAt: string;
}

export interface CreatedInvite extends InviteInfo {
  /** The full sign-up link to send. Shown only in this response. */
  url: string;
}

/** A one-time password reset link an admin makes for a user. */
export interface ResetLink {
  url: string;
  expiresAt: string;
}

export interface InstanceSettingsInfo {
  signupMode: SignupMode;
}
