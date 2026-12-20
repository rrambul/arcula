import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { TransactionStatus, TransactionType } from "@arcula/shared-types";
import { useNotifications } from "./use-notifications";

vi.mock("@/features/transactions", () => ({
  useTransactions: vi.fn(() => ({ data: [] })),
  useMonthlySummary: vi.fn(() => ({ data: undefined })),
}));

import { useTransactions, useMonthlySummary } from "@/features/transactions";
const mockTx = vi.mocked(useTransactions);
const mockSummary = vi.mocked(useMonthlySummary);

function daysFromNow(n: number): Date {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return d;
}

const baseTx = {
  id: "t",
  userId: "u",
  categoryId: "c",
  creditCardId: null,
  installmentPurchaseId: null,
  installmentNumber: null,
  recurringGroupId: null,
  recurrenceFrequency: null,
  tags: [],
  fundId: null,
  creditCardName: null,
  description: null,
  amount: 100,
  type: TransactionType.EXPENSE,
  status: TransactionStatus.PLANNED,
  createdAt: new Date(),
  updatedAt: new Date(),
};

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  mockTx.mockReturnValue({ data: [] } as any);
  mockSummary.mockReturnValue({ data: undefined } as any);
});

describe("useNotifications", () => {
  it("returns no notifications when there is no data", () => {
    const { result } = renderHook(() => useNotifications());
    expect(result.current.notifications).toEqual([]);
  });

  it("flags overdue transactions", () => {
    mockTx.mockReturnValue({
      data: [
        {
          ...baseTx,
          id: "o1",
          title: "Late",
          date: daysFromNow(-3),
          status: TransactionStatus.OVERDUE,
        },
        {
          ...baseTx,
          id: "o2",
          title: "Late2",
          date: daysFromNow(-1),
          status: TransactionStatus.OVERDUE,
        },
      ],
    } as any);
    const { result } = renderHook(() => useNotifications());
    const overdue = result.current.notifications.find((n) => n.id === "overdue");
    expect(overdue).toBeDefined();
    expect(overdue!.severity).toBe("danger");
    expect(overdue!.values.count).toBe(2);
  });

  it("flags upcoming planned bills within 7 days but not beyond", () => {
    mockTx.mockReturnValue({
      data: [
        {
          ...baseTx,
          id: "u1",
          title: "Soon",
          date: daysFromNow(3),
          status: TransactionStatus.PLANNED,
        },
        {
          ...baseTx,
          id: "u2",
          title: "Later",
          date: daysFromNow(30),
          status: TransactionStatus.PLANNED,
        },
      ],
    } as any);
    const { result } = renderHook(() => useNotifications());
    const upcoming = result.current.notifications.find((n) => n.id === "upcoming");
    expect(upcoming).toBeDefined();
    expect(upcoming!.values.count).toBe(1);
  });

  it("does not flag planned income as an upcoming bill", () => {
    mockTx.mockReturnValue({
      data: [
        {
          ...baseTx,
          id: "i1",
          title: "Paycheck",
          date: daysFromNow(2),
          type: TransactionType.RECEIVABLE,
          status: TransactionStatus.PLANNED,
        },
      ],
    } as any);
    const { result } = renderHook(() => useNotifications());
    expect(result.current.notifications.find((n) => n.id === "upcoming")).toBeUndefined();
  });

  it("flags budget groups that are over or near their target", () => {
    mockSummary.mockReturnValue({
      data: {
        budgetGroupSummary: [
          {
            budgetGroupId: "over",
            name: "Fixed",
            icon: null,
            color: null,
            monthlyTarget: 1000,
            actual: 1200,
          },
          {
            budgetGroupId: "near",
            name: "Lifestyle",
            icon: null,
            color: null,
            monthlyTarget: 1000,
            actual: 850,
          },
          {
            budgetGroupId: "ok",
            name: "Misc",
            icon: null,
            color: null,
            monthlyTarget: 1000,
            actual: 200,
          },
        ],
      },
    } as any);
    const { result } = renderHook(() => useNotifications());
    expect(result.current.notifications.find((n) => n.id === "bg-over-over")?.severity).toBe(
      "danger",
    );
    expect(result.current.notifications.find((n) => n.id === "bg-near-near")?.severity).toBe(
      "warning",
    );
    expect(result.current.notifications.find((n) => n.id === "bg-near-ok")).toBeUndefined();
    expect(result.current.notifications.find((n) => n.id === "bg-over-ok")).toBeUndefined();
  });

  it("ignores budget groups with no target", () => {
    mockSummary.mockReturnValue({
      data: {
        budgetGroupSummary: [
          { budgetGroupId: "z", name: "Z", icon: null, color: null, monthlyTarget: 0, actual: 500 },
        ],
      },
    } as any);
    const { result } = renderHook(() => useNotifications());
    expect(result.current.notifications).toEqual([]);
  });

  describe("dismissal", () => {
    function overdueTimes(n: number) {
      return Array.from({ length: n }, (_, i) => ({
        ...baseTx,
        id: `o${i}`,
        title: "Late",
        date: daysFromNow(-1),
        status: TransactionStatus.OVERDUE,
      }));
    }

    it("removes a notification once dismissed and persists it", () => {
      mockTx.mockReturnValue({ data: overdueTimes(1) } as any);
      const { result } = renderHook(() => useNotifications());
      const sig = result.current.notifications.find((n) => n.id === "overdue")!.signature;

      act(() => result.current.dismiss(sig));

      expect(result.current.notifications.find((n) => n.id === "overdue")).toBeUndefined();
      expect(JSON.parse(localStorage.getItem("pf:dismissed-notifications")!)).toContain(sig);
    });

    it("hydrates dismissals from localStorage on mount", () => {
      mockTx.mockReturnValue({ data: overdueTimes(1) } as any);
      localStorage.setItem("pf:dismissed-notifications", JSON.stringify(['overdue|{"count":1}']));
      const { result } = renderHook(() => useNotifications());
      expect(result.current.notifications.find((n) => n.id === "overdue")).toBeUndefined();
    });

    it("re-notifies when the underlying values change after a dismissal", () => {
      mockTx.mockReturnValue({ data: overdueTimes(1) } as any);
      const { result, rerender } = renderHook(() => useNotifications());
      act(() =>
        result.current.dismiss(
          result.current.notifications.find((n) => n.id === "overdue")!.signature,
        ),
      );
      expect(result.current.notifications.find((n) => n.id === "overdue")).toBeUndefined();

      mockTx.mockReturnValue({ data: overdueTimes(2) } as any);
      rerender();
      expect(result.current.notifications.find((n) => n.id === "overdue")).toBeDefined();
    });
  });
});
