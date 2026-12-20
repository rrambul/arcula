import { getMockServer } from "./global-setup";
import { stopMockSupabaseServer } from "./mock-supabase-server";

async function globalTeardown() {
  const server = getMockServer();
  if (server) {
    await stopMockSupabaseServer(server);
    console.log("✓ Mock Supabase server stopped");
  }
}

export default globalTeardown;
