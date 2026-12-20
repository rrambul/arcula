import { HttpException } from "@nestjs/common";
import { SupabaseAuthUsers } from "./supabase-auth-users";

const mockDeleteUser = jest.fn();
const mockCreateClient = jest.fn();

jest.mock("@supabase/supabase-js", () => ({
  createClient: (...args: unknown[]) => {
    mockCreateClient(...args);
    return { auth: { admin: { deleteUser: (id: string) => mockDeleteUser(id) } } };
  },
}));

describe("SupabaseAuthUsers", () => {
  const config = {
    getOrThrow: jest.fn((key: string) =>
      key === "SUPABASE_URL" ? "https://x.supabase.co" : "service-key",
    ),
  };

  afterEach(() => jest.clearAllMocks());

  it("builds the admin client from the Supabase URL and service role key", () => {
    new SupabaseAuthUsers(config as any);
    expect(mockCreateClient).toHaveBeenCalledWith("https://x.supabase.co", "service-key");
  });

  it("deletes the login", async () => {
    mockDeleteUser.mockResolvedValue({ error: null });

    await new SupabaseAuthUsers(config as any).delete("user-1");

    expect(mockDeleteUser).toHaveBeenCalledWith("user-1");
  });

  it("treats a login that is already gone as deleted, so a retry succeeds", async () => {
    mockDeleteUser.mockResolvedValue({ error: { message: "User not found", status: 404 } });

    await expect(new SupabaseAuthUsers(config as any).delete("user-1")).resolves.toBeUndefined();
  });

  it("rethrows the Supabase message as a bare Error, so the caller gets a 500", async () => {
    mockDeleteUser.mockResolvedValue({ error: { message: "User not allowed" } });

    const thrown = await new SupabaseAuthUsers(config as any)
      .delete("user-1")
      .catch((e: unknown) => e);

    expect(thrown).toBeInstanceOf(Error);
    expect(thrown).not.toBeInstanceOf(HttpException);
    expect((thrown as Error).message).toBe("Failed to delete auth user: User not allowed");
  });
});
