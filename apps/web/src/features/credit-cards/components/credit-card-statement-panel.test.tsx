import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen } from "@testing-library/react";
import type { CreditCardStatement } from "@arcula/shared-types";
import { makeCreditCard } from "@/test-utils";
import { CreditCardStatementPanel } from "./credit-card-statement-panel";

vi.mock("@arcula/shared-utils", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@arcula/shared-utils")>()),
  formatCurrency: (v: number) => `R$${v.toFixed(2)}`,
}));

const card = makeCreditCard({ creditLimit: 5000 });

function statement(overrides: Partial<CreditCardStatement> = {}): CreditCardStatement {
  return {
    creditCardId: card.id,
    cycleStart: "2026-05-06",
    cycleEnd: "2026-06-05",
    dueDate: "2026-06-15",
    statementTotal: 450.3,
    statementPaid: 0,
    usedLimit: 1250,
    plannedPurchases: 0,
    ...overrides,
  };
}

function renderPanel(
  s: CreditCardStatement | undefined,
  state = { isLoading: false, isError: false },
) {
  return render(<CreditCardStatementPanel card={card} statement={s} {...state} />);
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 5, 1, 12));
});

afterEach(() => {
  vi.useRealTimers();
});

describe("CreditCardStatementPanel", () => {
  it("shows the statement total with when it closes and is due", () => {
    renderPanel(statement());
    expect(screen.getByRole("heading", { name: "Statement" })).toBeInTheDocument();
    expect(screen.getByText("R$450.30")).toBeInTheDocument();
    expect(screen.getByText(/Closes Jun 5/)).toHaveTextContent("Closes Jun 5 · due Jun 15");
    expect(screen.getByText("R$450.30 to pay")).toBeInTheDocument();
  });

  it("says the statement closed once its closing day has passed", () => {
    vi.setSystemTime(new Date(2026, 5, 6, 9));
    renderPanel(statement());
    expect(screen.getByText(/Closed Jun 5/)).toBeInTheDocument();
  });

  it("splits a part-paid statement into paid and still to pay", () => {
    renderPanel(statement({ statementPaid: 300.1 }));
    expect(screen.getByText("R$300.10 paid · R$150.20 to pay")).toBeInTheDocument();
  });

  it("says a fully paid statement is paid", () => {
    renderPanel(statement({ statementPaid: 450.3 }));
    expect(screen.getByText("Paid")).toBeInTheDocument();
  });

  it("says so when nothing is on the statement", () => {
    renderPanel(statement({ statementTotal: 0 }));
    expect(screen.getByText("No expenses on this statement yet")).toBeInTheDocument();
  });

  it("shows the used limit as a bar with what is still available", () => {
    renderPanel(statement());
    expect(screen.getByText("R$1250.00")).toBeInTheDocument();
    expect(screen.getByRole("progressbar", { name: "Limit used" })).toHaveAttribute(
      "aria-valuenow",
      "25",
    );
    expect(screen.getByText("R$3750.00 available")).toBeInTheDocument();
  });

  it("shows how far over the limit the card is", () => {
    renderPanel(statement({ usedLimit: 5200 }));
    expect(screen.getByText("R$200.00 over the limit")).toBeInTheDocument();
    expect(screen.getByRole("progressbar", { name: "Limit used" })).toHaveAttribute(
      "aria-valuenow",
      "100",
    );
  });

  it("notes planned purchases apart, only when there are some", () => {
    const { rerender } = renderPanel(statement({ plannedPurchases: 300 }));
    expect(screen.getByText("Planned purchases not counted: R$300.00")).toBeInTheDocument();

    rerender(
      <CreditCardStatementPanel
        card={card}
        statement={statement()}
        isLoading={false}
        isError={false}
      />,
    );
    expect(screen.queryByText(/Planned purchases not counted/)).not.toBeInTheDocument();
  });

  it("shows a placeholder while loading and a line when the load failed", () => {
    const { container, rerender } = renderPanel(undefined, { isLoading: true, isError: false });
    // No accessible handle: the loading Skeleton is a bare div with no role or label.
    expect(container.querySelector(".animate-pulse")).toBeInTheDocument();

    rerender(
      <CreditCardStatementPanel card={card} statement={undefined} isLoading={false} isError />,
    );
    expect(screen.getByText("Couldn't load this card's statement.")).toBeInTheDocument();
  });

  it("renders nothing for a card without a statement yet", () => {
    const { container } = renderPanel(undefined);
    expect(container).toBeEmptyDOMElement();
  });
});
