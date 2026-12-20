import { getMockServer } from "./global-setup";
import { stopMockApiServer } from "./mock-api-server";

async function globalTeardown() {
  const server = getMockServer();
  if (server) {
    await stopMockApiServer(server);
    console.log("✓ Mock API server stopped");
  }
}

export default globalTeardown;
