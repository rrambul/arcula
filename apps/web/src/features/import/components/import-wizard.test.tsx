import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor, act } from "@testing-library/react";
import { toast } from "sonner";
import { ImportWizard } from "./import-wizard";

type ReviewCallbacks = {
  onToggle: (...args: never[]) => void;
  onToggleAll: (...args: never[]) => void;
  onCategoryChange: (...args: never[]) => void;
  onApplyToSimilar: (...args: never[]) => void;
  onTypeChange: (...args: never[]) => void;
  onExpandChange: (...args: never[]) => void;
};

const { preview, commit, catState, review } = vi.hoisted(() => ({
  preview: { mutateAsync: vi.fn(), isPending: false },
  commit: { mutateAsync: vi.fn(), isPending: false },
  catState: {
    data: [{ id: "c1", name: "Food", type: "EXPENSE" }] as Array<Record<string, unknown>>,
  },
  review: { props: null as ReviewCallbacks | null },
}));

vi.mock("sonner", () => ({
  toast: { error: vi.fn(), warning: vi.fn(), info: vi.fn(), success: vi.fn() },
}));

vi.mock("../api/use-import", () => ({
  useImportPreview: () => preview,
  useCommitImport: () => commit,
}));
vi.mock("@/features/categories", () => ({ useCategories: () => catState }));
vi.mock("@/features/credit-cards", () => ({
  useCreditCards: () => ({ data: [{ id: "cc-1", name: "Nubank" }] }),
}));
vi.mock("./import-review-table", () => ({
  // Capture props so tests can drive the row callbacks the real table would fire.
  ImportReviewTable: (props: ReviewCallbacks) => {
    review.props = props;
    return (
      <div data-testid="review-table">
        <select id="import-category-r1" aria-label="Category for Coffee" />
      </div>
    );
  },
}));
const pushMonth = vi.hoisted(() => vi.fn());
vi.mock("@/lib/stores/month-store", () => ({ useSetMonth: () => pushMonth }));

function previewRow(over: Record<string, unknown> = {}) {
  return {
    id: "r1",
    title: "Coffee",
    description: null,
    amount: 10,
    date: "2026-06-01",
    type: "EXPENSE",
    duplicate: false,
    suggestedCategoryId: "c1",
    installment: null,
    ...over,
  };
}

async function selectFile() {
  const file = new File(["date,amount\n2026-06-01,10"], "statement.csv", { type: "text/csv" });
  fireEvent.change(screen.getByLabelText(/Drag the CSV here/), { target: { files: [file] } });
  const analyze = screen.getByRole("button", { name: "Analyze file" });
  await waitFor(() => expect(analyze).not.toBeDisabled(), { timeout: 5000 });
  return analyze;
}

async function uploadAndAnalyze() {
  const analyze = await selectFile();
  fireEvent.click(analyze);
  await waitFor(() => expect(screen.getByTestId("review-table")).toBeInTheDocument(), {
    timeout: 5000,
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  // happy-dom's FileReader is async and slow enough under coverage to flake the
  // `waitFor` on the analyze button. A synchronous stub makes the flow
  // deterministic — the only thing the wizard needs is a non-empty CSV string.
  class SyncFileReader {
    result: string | null = null;
    onload: (() => void) | null = null;
    readAsText() {
      this.result = "date,amount\n2026-06-01,10";
      this.onload?.();
    }
  }
  vi.stubGlobal("FileReader", SyncFileReader);
  catState.data = [{ id: "c1", name: "Food", type: "EXPENSE" }];
  review.props = null;
  preview.mutateAsync.mockResolvedValue({
    rows: [previewRow()],
    warnings: [],
    detectedCard: null,
    aiAssisted: true,
  });
  commit.mutateAsync.mockResolvedValue({ transactionsCreated: 1, installmentPurchasesCreated: 0 });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("ImportWizard", () => {
  it("walks upload -> review -> import -> done", async () => {
    render(<ImportWizard />);
    await uploadAndAnalyze();
    expect(preview.mutateAsync).toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: /import 1 transaction$/i }));
    await waitFor(() => expect(commit.mutateAsync).toHaveBeenCalled());
    await waitFor(() => expect(screen.getByText("Import complete")).toBeInTheDocument());
  });

  it("shows the three steps with the first as current on the upload step", () => {
    render(<ImportWizard />);
    const steps = screen.getByRole("list", { name: "Import steps" });
    expect(steps).toHaveTextContent("Choose the file");
    expect(screen.getByText("Choose the file").closest("li")).toHaveAttribute(
      "aria-current",
      "step",
    );
    expect(screen.getByText("Only .csv, up to 2 MB")).toBeInTheDocument();
  });

  it("reads a CSV dropped on the zone", async () => {
    render(<ImportWizard />);
    const file = new File(["date,amount"], "dropped.csv", { type: "text/csv" });
    const zone = screen.getByLabelText(/Drag the CSV here/).closest("label")!;
    fireEvent.dragOver(zone);
    fireEvent.drop(zone, { dataTransfer: { files: [file] } });
    expect(await screen.findByText("Selected: dropped.csv")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Analyze file" })).toBeEnabled();
  });

  it("refuses a file that is not a CSV", () => {
    render(<ImportWizard />);
    const file = new File(["%PDF"], "statement.pdf", { type: "application/pdf" });
    fireEvent.change(screen.getByLabelText(/Drag the CSV here/), { target: { files: [file] } });
    expect(toast.error).toHaveBeenCalledWith(
      "That file is not a CSV. Export the statement as .csv and try again.",
    );
    expect(screen.getByRole("button", { name: "Analyze file" })).toBeDisabled();
  });

  it("shows a progress panel in place of the form while the AI analyzes the file", () => {
    preview.isPending = true;
    try {
      render(<ImportWizard />);
      expect(screen.getByRole("status")).toHaveTextContent(/This can take up to a minute/);
      expect(screen.queryByRole("button", { name: "Analyze file" })).not.toBeInTheDocument();
    } finally {
      preview.isPending = false;
    }
  });

  it("exposes the coachmark anchors on the upload step", () => {
    const { container } = render(<ImportWizard />);
    expect(container.querySelector('[data-tour="import-upload"]')).toBeInTheDocument();
    expect(container.querySelector('[data-tour="import-target"]')).toBeInTheDocument();
    expect(container.querySelector('[data-tour="import-analyze"]')).toBeInTheDocument();
  });

  it("blocks the import when an included row has no category", async () => {
    preview.mutateAsync.mockResolvedValue({
      rows: [previewRow({ suggestedCategoryId: null })],
      warnings: [],
      detectedCard: null,
      aiAssisted: true,
    });
    render(<ImportWizard />);
    await uploadAndAnalyze();

    expect(screen.getByText("1 row has no category")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /import 1 transaction$/i }));
    expect(commit.mutateAsync).not.toHaveBeenCalled();
    // The row says what is missing; the import takes the user to it instead of a toast.
    expect(toast.error).not.toHaveBeenCalled();
    expect(screen.getByLabelText("Category for Coffee")).toHaveFocus();
  });

  it("jumps to the first row with no category from the footer", async () => {
    preview.mutateAsync.mockResolvedValue({
      rows: [previewRow({ suggestedCategoryId: null })],
      warnings: [],
      detectedCard: null,
      aiAssisted: true,
    });
    render(<ImportWizard />);
    await uploadAndAnalyze();
    fireEvent.click(screen.getByRole("button", { name: "Go to the first one" }));
    expect(screen.getByLabelText("Category for Coffee")).toHaveFocus();
  });

  it("shows what the import will write before it runs", async () => {
    preview.mutateAsync.mockResolvedValue({
      rows: [
        previewRow({ id: "r1", amount: 10.5 }),
        previewRow({ id: "r2", amount: 1500, type: "RECEIVABLE" }),
      ],
      warnings: [],
      detectedCard: null,
      aiAssisted: true,
    });
    render(<ImportWizard />);
    await uploadAndAnalyze();
    expect(screen.getByText("2 rows selected")).toBeInTheDocument();
    expect(screen.getByText(/R\$\s?10,50 in expenses/)).toBeInTheDocument();
    expect(screen.getByText(/R\$\s?1\.500,00 in income/)).toBeInTheDocument();
  });

  it("surfaces warnings + the AI-disabled note and excludes duplicate rows", async () => {
    preview.mutateAsync.mockResolvedValue({
      rows: [previewRow({ id: "r1" }), previewRow({ id: "r2", duplicate: true })],
      warnings: ["Heads up"],
      detectedCard: null,
      aiAssisted: false,
    });
    render(<ImportWizard />);
    await uploadAndAnalyze();

    // Both stay on screen through the review, not as toasts that leave.
    expect(screen.getByText("Heads up")).toBeInTheDocument();
    expect(screen.getByText("AI is off — set categories manually.")).toBeInTheDocument();
    expect(toast.warning).not.toHaveBeenCalled();
    // Duplicate row defaults to excluded -> only one row counted.
    expect(screen.getByRole("button", { name: /import 1 transaction$/i })).toBeInTheDocument();
  });

  it("rejects a CSV over 2 MB with a toast and keeps the analyze button disabled", () => {
    render(<ImportWizard />);
    const file = new File(["date,amount"], "huge.csv", { type: "text/csv" });
    Object.defineProperty(file, "size", { value: 2 * 1024 * 1024 + 1 });
    fireEvent.change(screen.getByLabelText(/Drag the CSV here/), { target: { files: [file] } });

    expect(toast.error).toHaveBeenCalledWith(
      "That file is over 2 MB — export a shorter period and try again.",
    );
    expect(screen.getByRole("button", { name: "Analyze file" })).toBeDisabled();
    expect(screen.queryByText("huge.csv")).not.toBeInTheDocument();
  });

  it("errors and stays on the upload step when the preview has no rows", async () => {
    preview.mutateAsync.mockResolvedValue({
      rows: [],
      warnings: ["Nothing parsed"],
      detectedCard: null,
      aiAssisted: true,
    });
    render(<ImportWizard />);
    const analyze = await selectFile();
    fireEvent.click(analyze);

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("Nothing parsed"));
    expect(screen.queryByTestId("review-table")).not.toBeInTheDocument();
  });

  it("leaves the error toast to the global handler when the preview request throws", async () => {
    preview.mutateAsync.mockRejectedValue(new Error("boom"));
    render(<ImportWizard />);
    const analyze = await selectFile();
    fireEvent.click(analyze);

    await waitFor(() => expect(preview.mutateAsync).toHaveBeenCalled());
    // The global MutationCache handler shows the one error toast; a second here would double it.
    expect(toast.error).not.toHaveBeenCalled();
    expect(screen.queryByTestId("review-table")).not.toBeInTheDocument();
  });

  it("navigates back from review to the upload step", async () => {
    render(<ImportWizard />);
    await uploadAndAnalyze();
    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(screen.getByLabelText(/Drag the CSV here/)).toBeInTheDocument();
  });

  it("shows the no-categories notice on the review step", async () => {
    catState.data = [];
    render(<ImportWizard />);
    await uploadAndAnalyze();
    expect(screen.getByText("You have no categories yet.")).toBeInTheDocument();
  });

  it("relays the row callbacks the review table fires back into state", async () => {
    preview.mutateAsync.mockResolvedValue({
      rows: [previewRow({ id: "r1" }), previewRow({ id: "r2" })],
      warnings: [],
      detectedCard: null,
      aiAssisted: true,
    });
    render(<ImportWizard />);
    await uploadAndAnalyze();

    expect(review.props).not.toBeNull();
    act(() => {
      review.props!.onToggle("r1" as never, false as never);
      review.props!.onCategoryChange("r1" as never, "c1" as never);
      review.props!.onApplyToSimilar("r1" as never);
      review.props!.onTypeChange("r2" as never, "RECEIVABLE" as never);
      review.props!.onExpandChange("r1" as never, true as never);
    });
    // Toggling r1 off drops the included count from 2 to 1.
    expect(screen.getByRole("button", { name: /import 1 transaction$/i })).toBeInTheDocument();
    act(() => review.props!.onToggleAll(true as never));
    expect(screen.getByRole("button", { name: /import 2 transactions/i })).toBeInTheDocument();
  });

  it("imports income rows as RECEIVED and carries installment metadata", async () => {
    preview.mutateAsync.mockResolvedValue({
      rows: [previewRow({ id: "r1", type: "RECEIVABLE", installment: { number: 2, total: 12 } })],
      warnings: [],
      detectedCard: null,
      aiAssisted: true,
    });
    render(<ImportWizard />);
    await uploadAndAnalyze();
    act(() => review.props!.onExpandChange("r1" as never, true as never));

    fireEvent.click(screen.getByRole("button", { name: /import 1 transaction$/i }));
    await waitFor(() => expect(commit.mutateAsync).toHaveBeenCalled());
    const payload = commit.mutateAsync.mock.calls.at(-1)![0];
    expect(payload.rows[0]).toMatchObject({
      status: "RECEIVED",
      installmentNumber: 2,
      installmentTotal: 12,
    });
  });

  it("attaches an existing card target to the commit payload", async () => {
    render(<ImportWizard />);
    fireEvent.change(screen.getByLabelText("Apply to"), { target: { value: "cc-1" } });
    await uploadAndAnalyze();

    fireEvent.click(screen.getByRole("button", { name: /import 1 transaction$/i }));
    await waitFor(() => expect(commit.mutateAsync).toHaveBeenCalled());
    const payload = commit.mutateAsync.mock.calls.at(-1)![0];
    expect(payload.creditCardId).toBe("cc-1");
    expect(payload.newCard).toBeUndefined();
  });

  it("validates the new-card form before importing, then sends it", async () => {
    render(<ImportWizard />);
    fireEvent.change(screen.getByLabelText("Apply to"), { target: { value: "new" } });
    await uploadAndAnalyze();

    // Empty new-card fields block the import.
    fireEvent.click(screen.getByRole("button", { name: /import 1 transaction$/i }));
    expect(commit.mutateAsync).not.toHaveBeenCalled();
    expect(toast.error).toHaveBeenCalledWith(
      "Fill in the new card's name, limit, closing and due day.",
    );

    fireEvent.change(screen.getByLabelText("Card name"), { target: { value: "Itau" } });
    expect(screen.getByRole("heading", { name: "New card" })).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/Credit limit/), { target: { value: "1.500,50" } });
    fireEvent.change(screen.getByLabelText("Closing day"), { target: { value: "5" } });
    fireEvent.change(screen.getByLabelText("Due day"), { target: { value: "15" } });

    fireEvent.click(screen.getByRole("button", { name: /import 1 transaction$/i }));
    await waitFor(() => expect(commit.mutateAsync).toHaveBeenCalled());
    const payload = commit.mutateAsync.mock.calls.at(-1)![0];
    expect(payload.newCard).toMatchObject({
      name: "Itau",
      brand: null,
      creditLimit: 1500.5,
      closingDay: 5,
      dueDay: 15,
    });
  });

  it("resets back to the upload step from the done screen", async () => {
    render(<ImportWizard />);
    await uploadAndAnalyze();
    fireEvent.click(screen.getByRole("button", { name: /import 1 transaction$/i }));
    await waitFor(() => expect(screen.getByText("Import complete")).toBeInTheDocument());

    fireEvent.click(screen.getByRole("button", { name: /import another file/i }));
    expect(screen.getByLabelText(/Drag the CSV here/)).toBeInTheDocument();
  });

  it("opens Transactions on the imported months, not the selected one", async () => {
    preview.mutateAsync.mockResolvedValue({
      rows: [
        previewRow({ id: "r1", date: "2026-10-30" }),
        previewRow({ id: "r2", date: "2026-11-02" }),
      ],
      warnings: [],
      detectedCard: null,
      aiAssisted: true,
    });
    commit.mutateAsync.mockResolvedValue({
      transactionsCreated: 2,
      installmentPurchasesCreated: 1,
    });
    render(<ImportWizard />);
    await uploadAndAnalyze();
    fireEvent.click(screen.getByRole("button", { name: /import 2 transactions/i }));
    await waitFor(() => expect(screen.getByText("Import complete")).toBeInTheDocument());

    expect(screen.getByText("Created 2 transactions and 1 installment plan.")).toBeInTheDocument();
    const latest = screen.getByRole("link", { name: "View transactions for November 2026" });
    expect(latest).toHaveAttribute("href", "/transactions");
    fireEvent.click(latest);
    expect(pushMonth).toHaveBeenCalledWith("2026-11");
    fireEvent.click(screen.getByRole("link", { name: "October 2026" }));
    expect(pushMonth).toHaveBeenCalledWith("2026-10");
  });

  it("leaves the error toast to the global handler when the commit request throws", async () => {
    commit.mutateAsync.mockRejectedValue(new Error("nope"));
    render(<ImportWizard />);
    await uploadAndAnalyze();
    fireEvent.click(screen.getByRole("button", { name: /import 1 transaction$/i }));

    await waitFor(() => expect(commit.mutateAsync).toHaveBeenCalled());
    expect(toast.error).not.toHaveBeenCalled();
    expect(screen.queryByText("Import complete")).not.toBeInTheDocument();
  });
});
