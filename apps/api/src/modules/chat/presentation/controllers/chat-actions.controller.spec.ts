import { BadRequestException, ParseUUIDPipe } from "@nestjs/common";
import { ROUTE_ARGS_METADATA } from "@nestjs/common/constants";
import { ChatActionsController } from "./chat-actions.controller";

describe("ChatActionsController", () => {
  const proposals = {
    listPending: jest.fn(),
    confirm: jest.fn(),
    reject: jest.fn(),
  };
  let controller: ChatActionsController;

  const row = {
    id: "action-1",
    kind: "create_transaction",
    payload: { secret: "never leaves the server" },
    preview: { fields: [{ key: "amount", value: "R$ 12,50" }], destructive: false, writeCount: 1 },
    summary: "Record expense",
    status: "PENDING",
    affectedCount: null,
    error: null,
    expiresAt: new Date("2026-07-31T12:00:00Z"),
    createdAt: new Date("2026-07-31T11:00:00Z"),
  };

  beforeEach(() => {
    controller = new ChatActionsController(proposals as any);
    jest.clearAllMocks();
  });

  it("lists the pending actions for the user", async () => {
    proposals.listPending.mockResolvedValue([row]);
    const result = await controller.list("user-1");
    expect(proposals.listPending).toHaveBeenCalledWith("user-1", undefined);
    expect(result[0]!.id).toBe("action-1");
  });

  it("scopes the list to a thread when asked", async () => {
    proposals.listPending.mockResolvedValue([]);
    await controller.list("user-1", "thread-1");
    expect(proposals.listPending).toHaveBeenCalledWith("user-1", "thread-1");
  });

  it("validates threadId as a uuid, so garbage is a 400 rather than a database error", async () => {
    const args = Reflect.getMetadata(ROUTE_ARGS_METADATA, ChatActionsController, "list") as Record<
      string,
      { data?: string; pipes: unknown[] }
    >;
    const threadArg = Object.values(args).find((a) => a.data === "threadId");
    const pipe = threadArg?.pipes.find((p) => p instanceof ParseUUIDPipe);
    expect(pipe).toBeDefined();

    const meta = { type: "query" as const, data: "threadId" };
    await expect(pipe!.transform("not-a-uuid", meta)).rejects.toThrow(BadRequestException);
    await expect(pipe!.transform(undefined as never, meta)).resolves.toBeUndefined();
    await expect(pipe!.transform("11111111-1111-4111-8111-111111111111", meta)).resolves.toBe(
      "11111111-1111-4111-8111-111111111111",
    );
  });

  it("confirms by id alone — the caller supplies no payload", async () => {
    proposals.confirm.mockResolvedValue({ ...row, status: "CONFIRMED" });
    const result = await controller.confirm("action-1", "user-1", "en");

    expect(proposals.confirm).toHaveBeenCalledWith("user-1", "action-1", "en");
    expect(result.status).toBe("CONFIRMED");
    // The stored payload must never travel to the client.
    expect(JSON.stringify(result)).not.toContain("never leaves the server");
  });

  it("defaults the locale rather than rendering in whatever the caller sends", async () => {
    proposals.confirm.mockResolvedValue(row);
    await controller.confirm("action-1", "user-1");
    expect(proposals.confirm).toHaveBeenCalledWith("user-1", "action-1", "pt-BR");
  });

  it("collapses an unknown locale to pt-BR and an English variant to en", async () => {
    proposals.confirm.mockResolvedValue(row);
    await controller.confirm("action-1", "user-1", "x-!!");
    await controller.confirm("action-1", "user-1", "en-US");
    expect(proposals.confirm.mock.calls.map((c) => c[2])).toEqual(["pt-BR", "en"]);
  });

  it("rejects by id", async () => {
    proposals.reject.mockResolvedValue({ ...row, status: "REJECTED" });
    const result = await controller.reject("action-1", "user-1");
    expect(proposals.reject).toHaveBeenCalledWith("user-1", "action-1");
    expect(result.status).toBe("REJECTED");
  });
});
