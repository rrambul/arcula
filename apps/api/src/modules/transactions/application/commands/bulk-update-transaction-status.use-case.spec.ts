import { NotFoundException } from "@nestjs/common";
import { TransactionStatus } from "@arcula/shared-types";
import { BulkUpdateTransactionStatusUseCase } from "./bulk-update-transaction-status.use-case";
import type { ITransactionRepository } from "../../domain/repositories/transaction.repository.interface";
import type { OwnedRefsService } from "../../../../infrastructure/ownership/owned-refs.service";

describe("BulkUpdateTransactionStatusUseCase", () => {
  let useCase: BulkUpdateTransactionStatusUseCase;
  let repo: jest.Mocked<ITransactionRepository>;
  let ownedRefs: { assertTransactions: jest.Mock };

  beforeEach(() => {
    repo = {
      findAll: jest.fn(),
      findByIdAndUserId: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      deleteByRecurringGroupId: jest.fn(),
      setRecurringGroupId: jest.fn(),
      findDatesByRecurringGroupId: jest.fn(),
      updateStatusMany: jest.fn().mockResolvedValue(0),
      reassignCategory: jest.fn(),
      createMany: jest.fn(),
    };
    ownedRefs = { assertTransactions: jest.fn().mockResolvedValue(undefined) };
    useCase = new BulkUpdateTransactionStatusUseCase(
      repo,
      ownedRefs as unknown as OwnedRefsService,
    );
  });

  it("refuses the batch before writing when an id is not the caller's", async () => {
    ownedRefs.assertTransactions.mockRejectedValue(new NotFoundException("Transaction not found"));

    await expect(
      useCase.execute("user-1", { items: [{ id: "theirs", status: TransactionStatus.PAID }] }),
    ).rejects.toThrow(NotFoundException);
    expect(ownedRefs.assertTransactions).toHaveBeenCalledWith("user-1", ["theirs"]);
    expect(repo.updateStatusMany).not.toHaveBeenCalled();
  });

  it("updates the whole batch in one repository call, grouped by status", async () => {
    repo.updateStatusMany.mockResolvedValue(3);

    const result = await useCase.execute("user-1", {
      items: [
        { id: "a", status: TransactionStatus.PAID },
        { id: "b", status: TransactionStatus.RECEIVED },
        { id: "c", status: TransactionStatus.PAID },
      ],
    });

    expect(result).toEqual({ updated: 3 });
    expect(repo.updateStatusMany).toHaveBeenCalledTimes(1);
    expect(repo.updateStatusMany).toHaveBeenCalledWith("user-1", [
      { status: TransactionStatus.PAID, ids: ["a", "c"], skipPlannedInstallments: true },
      { status: TransactionStatus.RECEIVED, ids: ["b"], skipPlannedInstallments: false },
    ]);
    expect(repo.update).not.toHaveBeenCalled();
  });

  it("handles a large bill in a single call", async () => {
    const items = Array.from({ length: 56 }, (_, i) => ({
      id: `tx-${i}`,
      status: TransactionStatus.PAID,
    }));
    repo.updateStatusMany.mockResolvedValue(56);

    await expect(useCase.execute("user-1", { items })).resolves.toEqual({ updated: 56 });
    expect(repo.updateStatusMany).toHaveBeenCalledTimes(1);
    expect(repo.updateStatusMany.mock.calls[0]?.[1]?.[0]?.ids).toHaveLength(56);
  });

  it("lets the last status win when an id repeats", async () => {
    await useCase.execute("user-1", {
      items: [
        { id: "a", status: TransactionStatus.PAID },
        { id: "a", status: TransactionStatus.PLANNED },
      ],
    });

    expect(repo.updateStatusMany).toHaveBeenCalledWith("user-1", [
      { status: TransactionStatus.PLANNED, ids: ["a"], skipPlannedInstallments: false },
    ]);
  });

  it("propagates repository errors", async () => {
    repo.updateStatusMany.mockRejectedValue(new Error("Database error"));
    await expect(
      useCase.execute("user-1", { items: [{ id: "a", status: TransactionStatus.PAID }] }),
    ).rejects.toThrow("Database error");
  });
});
