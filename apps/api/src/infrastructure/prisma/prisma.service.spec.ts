import { PrismaService } from "./prisma.service";
import type { PinoLogger } from "nestjs-pino";

const mockLogger = {
  setContext: jest.fn(),
  warn: jest.fn(),
  error: jest.fn(),
} as unknown as PinoLogger;

describe("PrismaService", () => {
  let service: PrismaService;

  beforeEach(() => {
    service = new PrismaService(mockLogger);
    service.$connect = jest.fn().mockResolvedValue(undefined);
    service.$disconnect = jest.fn().mockResolvedValue(undefined);
    service.$on = jest.fn();
  });

  it("connects on module init", async () => {
    await service.onModuleInit();
    expect(service.$connect).toHaveBeenCalled();
  });

  it("disconnects on module destroy", async () => {
    await service.onModuleDestroy();
    expect(service.$disconnect).toHaveBeenCalled();
  });

  it("registers $on handlers for warn and error events during onModuleInit", async () => {
    await service.onModuleInit();

    expect(service.$on).toHaveBeenCalledWith("warn", expect.any(Function));
    expect(service.$on).toHaveBeenCalledWith("error", expect.any(Function));
  });

  it("event handlers log messages correctly", async () => {
    type Handler = (event: { message: string }) => void;
    const handlers: Record<string, Handler> = {};
    (service.$on as jest.Mock).mockImplementation((event: string, handler: Handler) => {
      handlers[event] = handler;
    });

    await service.onModuleInit();

    handlers["warn"]!({ message: "slow query detected" });
    expect(mockLogger.warn).toHaveBeenCalledWith("slow query detected");

    handlers["error"]!({ message: "connection lost" });
    expect(mockLogger.error).toHaveBeenCalledWith("connection lost");
  });
});
