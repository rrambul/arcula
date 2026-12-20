import { createClient } from "@/lib/supabase/client";
import { ApiError } from "./api-error";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001";

async function getAuthHeaders(): Promise<HeadersInit> {
  const supabase = createClient();

  let token: string | undefined;

  const { data: sessionData } = await supabase.auth.getSession();
  token = sessionData.session?.access_token;

  if (!token) {
    const { data: userData } = await supabase.auth.getUser();
    if (userData.user) {
      const { data: refreshedSession } = await supabase.auth.getSession();
      token = refreshedSession.session?.access_token;
    }
  }

  return {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

/** The error body the API sends (Nest's shape); any field may be missing. */
interface ErrorBody {
  message?: string | string[];
  errors?: Record<string, string[]>;
}

async function toApiError(response: Response): Promise<ApiError> {
  const requestId = response.headers.get("x-request-id");
  const body = (await response.json().catch(() => ({}))) as ErrorBody;
  const message = Array.isArray(body.message)
    ? body.message.join(", ")
    : (body.message ?? `HTTP ${response.status}`);
  return new ApiError(message, response.status, requestId, body.errors);
}

async function handleResponse<T>(response: Response): Promise<T> {
  if (!response.ok) {
    throw await toApiError(response);
  }
  return response.json() as Promise<T>;
}

export const apiClient = {
  async get<T>(path: string): Promise<T> {
    const headers = await getAuthHeaders();
    const response = await fetch(`${API_URL}/api${path}`, { headers });
    return handleResponse<T>(response);
  },

  async post<T>(path: string, body: unknown): Promise<T> {
    const headers = await getAuthHeaders();
    const response = await fetch(`${API_URL}/api${path}`, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
    });
    return handleResponse<T>(response);
  },

  async patch<T>(path: string, body: unknown): Promise<T> {
    const headers = await getAuthHeaders();
    const response = await fetch(`${API_URL}/api${path}`, {
      method: "PATCH",
      headers,
      body: JSON.stringify(body),
    });
    return handleResponse<T>(response);
  },

  async delete(path: string): Promise<void> {
    const headers = await getAuthHeaders();
    const response = await fetch(`${API_URL}/api${path}`, {
      method: "DELETE",
      headers,
    });
    if (!response.ok) {
      throw await toApiError(response);
    }
  },
};
