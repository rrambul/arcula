import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { TransactionFormDialog } from "./transaction-form-dialog";

// Vision on, so the receipt scan button shows.
vi.mock("@/features/ai-status", () => ({
  useAiStatus: () => ({ data: { enabled: true, vision: true } }),
}));

vi.mock("../api/use-transactions", () => ({
  useCreateTransaction: vi.fn(() => ({ mutate: vi.fn(), isPending: false })),
  useUpdateTransaction: vi.fn(() => ({ mutate: vi.fn(), isPending: false })),
}));
vi.mock("../api/use-suggest-category", () => ({
  useSuggestCategory: vi.fn(() => ({ mutate: vi.fn(), isPending: false })),
}));

const scanMutate = vi.fn();
vi.mock("../api/use-scan-receipt", () => ({
  useScanReceipt: vi.fn(() => ({ mutate: scanMutate, isPending: false })),
}));

vi.mock("@/features/categories", () => ({
  useCategories: vi.fn(() => ({ data: [{ id: "c1", name: "Transport", type: "EXPENSE" }] })),
}));
vi.mock("@/features/funds", () => ({ useFunds: vi.fn(() => ({ data: [] })) }));
vi.mock("@/features/credit-cards", () => ({ useCreditCards: vi.fn(() => ({ data: [] })) }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));

beforeEach(() => vi.clearAllMocks());

function fileInput(): HTMLInputElement {
  // No accessible handle: the file input is hidden and aria-hidden; the "Scan receipt" button opens it.
  return document.querySelector('input[type="file"]') as HTMLInputElement;
}

describe("TransactionFormDialog — receipt scan", () => {
  it("offers a scan button in create mode", () => {
    render(<TransactionFormDialog open onOpenChange={vi.fn()} />);
    expect(screen.getByRole("button", { name: /scan receipt/i })).toBeInTheDocument();
  });

  it("pre-fills editable fields and suggests a category from the extraction (no auto-save)", async () => {
    const user = userEvent.setup();
    scanMutate.mockImplementation((_args, opts) =>
      opts.onSuccess({
        merchant: "Uber",
        amount: 24,
        date: "2026-06-01",
        suggestedCategoryId: "c1",
        suggestedCategoryName: "Transport",
      }),
    );
    const onOpenChange = vi.fn();
    render(<TransactionFormDialog open onOpenChange={onOpenChange} />);

    const file = new File(["x"], "receipt.png", { type: "image/png" });
    await user.upload(fileInput(), file);

    await waitFor(() => expect(scanMutate).toHaveBeenCalled());
    // base64 + mediaType were posted
    expect(scanMutate.mock.calls[0]![0]).toMatchObject({ mediaType: "image/png" });

    // fields pre-filled (editable — user reviews)
    await waitFor(() => expect(screen.getByLabelText(/title/i)).toHaveValue("Uber"));
    expect(screen.getByLabelText(/amount/i)).toHaveValue("24.00");

    // category is only SUGGESTED, not applied
    expect(screen.getByRole("button", { name: /suggested:\s*transport/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/category/i)).toHaveValue("");

    // nothing was saved
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it("rejects a file that is not a supported image and never uploads it", async () => {
    // applyAccept off: the input's accept="image/*" would drop the PDF before the
    // component's own type check, which is what this test proves.
    const user = userEvent.setup({ applyAccept: false });
    render(<TransactionFormDialog open onOpenChange={vi.fn()} />);
    const file = new File(["%PDF"], "receipt.pdf", { type: "application/pdf" });
    await user.upload(fileInput(), file);

    expect(toast.error).toHaveBeenCalledWith("Use a JPEG, PNG, WebP or GIF image");
    expect(scanMutate).not.toHaveBeenCalled();
  });

  it("rejects an image over 5 MB before reading it", async () => {
    const user = userEvent.setup();
    render(<TransactionFormDialog open onOpenChange={vi.fn()} />);
    const file = new File(["x"], "huge.png", { type: "image/png" });
    Object.defineProperty(file, "size", { value: 5 * 1024 * 1024 + 1 });
    await user.upload(fileInput(), file);

    expect(toast.error).toHaveBeenCalledWith("That image is over 5 MB — pick a smaller one");
    expect(scanMutate).not.toHaveBeenCalled();
  });

  it("accepts an image of exactly 5 MB", async () => {
    const user = userEvent.setup();
    render(<TransactionFormDialog open onOpenChange={vi.fn()} />);
    const file = new File(["x"], "ok.webp", { type: "image/webp" });
    Object.defineProperty(file, "size", { value: 5 * 1024 * 1024 });
    await user.upload(fileInput(), file);

    await waitFor(() => expect(scanMutate).toHaveBeenCalled());
    expect(scanMutate.mock.calls[0]![0]).toMatchObject({ mediaType: "image/webp" });
    expect(toast.error).not.toHaveBeenCalled();
  });

  it("does not show the scan button when editing an existing transaction", () => {
    const tx = {
      id: "t1",
      title: "Old",
      amount: 10,
      type: "EXPENSE",
      status: "PAID",
      date: "2026-06-01",
      categoryId: "c1",
      description: null,
      creditCardId: null,
      fundId: null,
      tags: [],
      recurrenceFrequency: null,
    } as any;
    render(<TransactionFormDialog open onOpenChange={vi.fn()} transaction={tx} />);
    expect(screen.queryByRole("button", { name: /scan receipt/i })).not.toBeInTheDocument();
  });
});
