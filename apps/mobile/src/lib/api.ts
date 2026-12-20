import { supabase } from "./supabase";

const API_URL = process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:3001";

class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

async function authHeaders(): Promise<Record<string, string>> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  return {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

async function handle<T>(res: Response): Promise<T> {
  if (!res.ok) {
    const body: unknown = await res.json().catch(() => ({}));
    const raw =
      typeof body === "object" && body !== null && "message" in body ? body.message : undefined;
    // The API's error body carries `message` as a string or a list of strings.
    const message = Array.isArray(raw)
      ? raw.join(", ")
      : typeof raw === "string"
        ? raw
        : `HTTP ${res.status}`;
    throw new ApiError(message, res.status);
  }
  return res.json() as Promise<T>;
}

/** Thin REST client mirroring the web app — fetch + Supabase bearer token. */
export const apiClient = {
  async get<T>(path: string): Promise<T> {
    const res = await fetch(`${API_URL}/api${path}`, { headers: await authHeaders() });
    return handle<T>(res);
  },
  async post<T>(path: string, body: unknown): Promise<T> {
    const res = await fetch(`${API_URL}/api${path}`, {
      method: "POST",
      headers: await authHeaders(),
      body: JSON.stringify(body),
    });
    return handle<T>(res);
  },
  async patch<T>(path: string, body: unknown): Promise<T> {
    const res = await fetch(`${API_URL}/api${path}`, {
      method: "PATCH",
      headers: await authHeaders(),
      body: JSON.stringify(body),
    });
    return handle<T>(res);
  },
  async delete(path: string): Promise<void> {
    const res = await fetch(`${API_URL}/api${path}`, {
      method: "DELETE",
      headers: await authHeaders(),
    });
    if (!res.ok) throw new ApiError(`HTTP ${res.status}`, res.status);
  },
};
