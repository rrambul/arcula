import "reflect-metadata";
import { THROTTLER_LIMIT, THROTTLER_TTL } from "@nestjs/throttler/dist/throttler.constants";
import { Test, TestingModule } from "@nestjs/testing";
import { ImportController } from "./import.controller";
import { PreviewImportUseCase } from "../../application/commands/preview-import.use-case";
import { CommitImportUseCase } from "../../application/commands/commit-import.use-case";

describe("ImportController", () => {
  let controller: ImportController;
  const previewExec = jest.fn();
  const commitExec = jest.fn();

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [ImportController],
      providers: [
        { provide: PreviewImportUseCase, useValue: { execute: previewExec } },
        { provide: CommitImportUseCase, useValue: { execute: commitExec } },
      ],
    }).compile();

    controller = module.get(ImportController);
  });

  afterEach(() => jest.clearAllMocks());

  it("delegates preview to the use case with the current user id", () => {
    previewExec.mockReturnValue("preview-result");
    const body = { csv: "a,b\n1,2" } as any;

    expect(controller.preview("user-1", body)).toBe("preview-result");
    expect(previewExec).toHaveBeenCalledWith("user-1", body);
  });

  it("delegates commit to the use case with the current user id", () => {
    commitExec.mockReturnValue("commit-result");
    const body = { rows: [] } as any;

    expect(controller.commit("user-1", body)).toBe("commit-result");
    expect(commitExec).toHaveBeenCalledWith("user-1", body);
  });

  it("tightly throttles preview (uncached AI) but not commit", () => {
    const preview = ImportController.prototype.preview;
    expect(Reflect.getMetadata(THROTTLER_LIMIT + "short", preview)).toBe(2);
    expect(Reflect.getMetadata(THROTTLER_TTL + "short", preview)).toBe(1000);
    expect(Reflect.getMetadata(THROTTLER_LIMIT + "medium", preview)).toBe(20);
    expect(Reflect.getMetadata(THROTTLER_TTL + "medium", preview)).toBe(60_000);

    const commit = ImportController.prototype.commit;
    expect(Reflect.getMetadata(THROTTLER_LIMIT + "short", commit)).toBeUndefined();
    expect(Reflect.getMetadata(THROTTLER_LIMIT + "medium", commit)).toBeUndefined();
  });
});
