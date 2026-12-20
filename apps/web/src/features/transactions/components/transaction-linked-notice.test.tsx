import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { TransactionLinkedNotice } from "./transaction-linked-notice";
import { makeTransaction } from "@/test-utils";

const tx = (overrides: Record<string, unknown>) => makeTransaction(overrides);

describe("TransactionLinkedNotice", () => {
  it("says a goal deposit wrote the row and links to Goals", () => {
    render(<TransactionLinkedNotice transaction={tx({ fundContributionId: "c-1" })} />);
    expect(screen.getByRole("note")).toHaveTextContent("A goal deposit created this transaction");
    expect(screen.getByRole("link", { name: "Open Goals" })).toHaveAttribute("href", "/funds");
  });

  it("says an investment wrote the row and links to Investments", () => {
    render(<TransactionLinkedNotice transaction={tx({ investmentMovementId: "m-1" })} />);
    expect(screen.getByRole("link", { name: "Open Investments" })).toHaveAttribute(
      "href",
      "/investments",
    );
  });

  it("says a delete only takes the row out of the month", () => {
    render(
      <TransactionLinkedNotice transaction={tx({ fundContributionId: "c-1" })} action="delete" />,
    );
    expect(screen.getByRole("note")).toHaveTextContent("the goal keeps the deposit");
  });

  it("renders nothing for a row typed here", () => {
    const { container } = render(<TransactionLinkedNotice transaction={tx({})} />);
    expect(container).toBeEmptyDOMElement();
  });
});
