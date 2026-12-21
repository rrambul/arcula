import { Injectable, ServiceUnavailableException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import {
  GoogleAccessRevokedError,
  GoogleFileNotFoundError,
  GoogleGrantError,
  GoogleRateLimitError,
  type GoogleGrant,
  type IGoogleDriveGateway,
  type SheetContent,
} from "../../domain/services/google-drive.gateway.interface";
import { buildSheetRequests } from "./sheets-requests";

const AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const TOKEN_URL = "https://oauth2.googleapis.com/token";
const REVOKE_URL = "https://oauth2.googleapis.com/revoke";
const USERINFO_URL = "https://openidconnect.googleapis.com/v1/userinfo";
const DRIVE_FILES_URL = "https://www.googleapis.com/drive/v3/files";
const SHEETS_URL = "https://sheets.googleapis.com/v4/spreadsheets";

/**
 * drive.file only reaches files this app created, which is all the sync
 * needs, and Google treats it as non-sensitive (no security review).
 */
export const DRIVE_SCOPE = "https://www.googleapis.com/auth/drive.file";
const SCOPES = ["openid", "email", DRIVE_SCOPE];

const REQUEST_TIMEOUT_MS = 20_000;
const SPREADSHEET_MIME = "application/vnd.google-apps.spreadsheet";

/**
 * The Google REST APIs over plain fetch: the sync uses eight endpoints, which
 * does not justify the googleapis SDK.
 */
@Injectable()
export class GoogleApisDriveGateway implements IGoogleDriveGateway {
  private readonly clientId: string | undefined;
  private readonly clientSecret: string | undefined;
  private readonly redirectUri: string | undefined;

  constructor(config: ConfigService) {
    this.clientId = config.get<string>("GOOGLE_CLIENT_ID") || undefined;
    this.clientSecret = config.get<string>("GOOGLE_CLIENT_SECRET") || undefined;
    this.redirectUri = config.get<string>("GOOGLE_REDIRECT_URI") || undefined;
  }

  isConfigured(): boolean {
    return !!(this.clientId && this.clientSecret && this.redirectUri);
  }

  /**
   * The OAuth client. The use cases check `isConfigured()` first; a call that
   * gets here without one fails here, instead of sending Google an empty
   * client id and reporting its rejection as the user's problem.
   */
  private oauthClient(): { clientId: string; clientSecret: string; redirectUri: string } {
    const { clientId, clientSecret, redirectUri } = this;
    if (!clientId || !clientSecret || !redirectUri) {
      throw new ServiceUnavailableException("Google Drive sync is not configured");
    }
    return { clientId, clientSecret, redirectUri };
  }

  buildAuthUrl(state: string): string {
    const { clientId, redirectUri } = this.oauthClient();
    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri,
      response_type: "code",
      scope: SCOPES.join(" "),
      // offline + consent: Google only returns a refresh token on a consent
      // screen, and the sync runs while the user is away.
      access_type: "offline",
      prompt: "consent",
      include_granted_scopes: "true",
      state,
    });
    return `${AUTH_URL}?${params.toString()}`;
  }

  async exchangeCode(code: string): Promise<GoogleGrant> {
    const { clientId, clientSecret, redirectUri } = this.oauthClient();
    const response = await this.request(TOKEN_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
      }).toString(),
    });
    if (!response.ok) {
      throw new GoogleGrantError(
        `Google rejected the authorization code (HTTP ${response.status})`,
      );
    }
    const tokens = (await response.json()) as {
      access_token?: string;
      refresh_token?: string;
      scope?: string;
    };
    // Google's consent screen lets the user untick single permissions.
    if (!tokens.scope?.split(" ").includes(DRIVE_SCOPE)) {
      throw new GoogleGrantError("The Google Drive permission was not granted");
    }
    if (!tokens.access_token || !tokens.refresh_token) {
      throw new GoogleGrantError("Google did not return a refresh token");
    }

    const userinfo = await this.request(USERINFO_URL, {
      headers: { Authorization: `Bearer ${tokens.access_token}` },
    });
    if (!userinfo.ok) {
      throw new GoogleGrantError(`Could not read the Google account (HTTP ${userinfo.status})`);
    }
    const { email } = (await userinfo.json()) as { email?: string };
    if (!email) throw new GoogleGrantError("Google did not return the account email");

    return { refreshToken: tokens.refresh_token, email };
  }

  async getAccessToken(refreshToken: string): Promise<string> {
    const { clientId, clientSecret } = this.oauthClient();
    const response = await this.request(TOKEN_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        refresh_token: refreshToken,
        client_id: clientId,
        client_secret: clientSecret,
        grant_type: "refresh_token",
      }).toString(),
    });
    if (!response.ok) {
      const body = (await response.json().catch(() => ({}))) as { error?: string };
      if (body.error === "invalid_grant") throw new GoogleAccessRevokedError();
      throw new Error(`Google token refresh failed (HTTP ${response.status})`);
    }
    const { access_token } = (await response.json()) as { access_token?: string };
    if (!access_token) throw new Error("Google token refresh returned no access token");
    return access_token;
  }

  async revoke(refreshToken: string): Promise<void> {
    try {
      await this.request(REVOKE_URL, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ token: refreshToken }).toString(),
      });
    } catch {
      // Best effort: the user can still remove the app in their Google account.
    }
  }

  async ensureFolder(accessToken: string, folderId: string | null, name: string): Promise<string> {
    if (folderId) {
      const response = await this.request(
        `${DRIVE_FILES_URL}/${encodeURIComponent(folderId)}?fields=id,trashed`,
        { headers: { Authorization: `Bearer ${accessToken}` } },
      );
      if (response.ok) {
        const folder = (await response.json()) as { trashed?: boolean };
        if (!folder.trashed) return folderId;
      } else if (response.status !== 404) {
        await this.fail(response, "Could not read the Drive folder");
      }
    }
    return this.createFile(accessToken, { name, mimeType: "application/vnd.google-apps.folder" });
  }

  createSpreadsheet(accessToken: string, name: string, folderId: string): Promise<string> {
    return this.createFile(accessToken, {
      name,
      mimeType: SPREADSHEET_MIME,
      parents: [folderId],
    });
  }

  async listTrashedSpreadsheets(accessToken: string): Promise<Set<string>> {
    // drive.file only lists files this app created.
    const ids = new Set<string>();
    let pageToken: string | undefined;
    do {
      const params = new URLSearchParams({
        q: `trashed = true and mimeType = '${SPREADSHEET_MIME}'`,
        fields: "nextPageToken,files(id)",
        pageSize: "1000",
        ...(pageToken ? { pageToken } : {}),
      });
      const response = await this.request(`${DRIVE_FILES_URL}?${params.toString()}`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (!response.ok) await this.fail(response, "Could not list the trashed spreadsheets");
      const page = (await response.json()) as { files?: { id: string }[]; nextPageToken?: string };
      for (const file of page.files ?? []) ids.add(file.id);
      pageToken = page.nextPageToken;
    } while (pageToken);
    return ids;
  }

  async writeSheet(
    accessToken: string,
    spreadsheetId: string,
    content: SheetContent,
  ): Promise<void> {
    const response = await this.request(
      `${SHEETS_URL}/${encodeURIComponent(spreadsheetId)}:batchUpdate`,
      {
        method: "POST",
        headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
        body: JSON.stringify({ requests: buildSheetRequests(content) }),
      },
    );
    if (response.status === 404) throw new GoogleFileNotFoundError(spreadsheetId);
    if (response.status === 400) {
      const body = (await response
        .clone()
        .json()
        .catch(() => ({}))) as { error?: { message?: string } };
      // The user deleted the synced first tab: the file can't hold the month any more.
      if (/no grid with id/i.test(body.error?.message ?? ""))
        throw new GoogleFileNotFoundError(spreadsheetId);
    }
    if (!response.ok) await this.fail(response, "Could not write the spreadsheet");
  }

  private async createFile(
    accessToken: string,
    metadata: Record<string, unknown>,
  ): Promise<string> {
    const response = await this.request(`${DRIVE_FILES_URL}?fields=id`, {
      method: "POST",
      headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
      body: JSON.stringify(metadata),
    });
    if (!response.ok) await this.fail(response, "Could not create the Drive file");
    const { id } = (await response.json()) as { id?: string };
    if (!id) throw new Error("Google Drive returned no file id");
    return id;
  }

  /** Throws the error that matches a failed response. */
  private async fail(response: Response, what: string): Promise<never> {
    if (response.status === 429) throw new GoogleRateLimitError();
    const body = (await response.json().catch(() => ({}))) as { error?: { message?: string } };
    // Drive reports a per-user rate limit as 403 with a "rate limit" reason.
    if (response.status === 403 && /rate limit/i.test(body.error?.message ?? "")) {
      throw new GoogleRateLimitError();
    }
    throw new Error(
      `${what} (HTTP ${response.status}${body.error?.message ? `: ${body.error.message}` : ""})`,
    );
  }

  private request(url: string, init: RequestInit): Promise<Response> {
    return fetch(url, { ...init, signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
  }
}
