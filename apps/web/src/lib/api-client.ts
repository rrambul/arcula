import { toApiError } from "./api-error";
import { getAccessToken, refreshSession } from "./auth/session";

/**
 * Calls the API on this same origin: Next rewrites `/api/*` to the API server,
 * so the refresh cookie is first-party and no CORS is involved.
 */
async function send(path: string, init: RequestInit): Promise<Response> {
  const request = (token: string | null) =>
    fetch(`/api${path}`, {
      ...init,
      credentials: "same-origin",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    });

  const response = await request(await getAccessToken());
  if (response.status !== 401) return response;

  // The token can expire between the check and the server (a sleeping laptop):
  // refresh once and retry. A second 401 means the session really ended.
  const refreshed = await refreshSession();
  return refreshed ? request(refreshed.accessToken) : response;
}

async function handleResponse<T>(response: Response): Promise<T> {
  if (!response.ok) {
    throw await toApiError(response);
  }
  return response.json() as Promise<T>;
}

export const apiClient = {
  async get<T>(path: string): Promise<T> {
    return handleResponse<T>(await send(path, {}));
  },

  async post<T>(path: string, body: unknown): Promise<T> {
    return handleResponse<T>(await send(path, { method: "POST", body: JSON.stringify(body) }));
  },

  async patch<T>(path: string, body: unknown): Promise<T> {
    return handleResponse<T>(await send(path, { method: "PATCH", body: JSON.stringify(body) }));
  },

  async delete(path: string): Promise<void> {
    const response = await send(path, { method: "DELETE" });
    if (!response.ok) {
      throw await toApiError(response);
    }
  },
};
