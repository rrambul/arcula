import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { EmptyState } from "./empty-state";
import { IconShoppingBag as ShoppingBag } from "@tabler/icons-react";

describe("EmptyState", () => {
  it("renders title and icon", () => {
    render(<EmptyState icon={ShoppingBag} title="No items yet" />);
    expect(screen.getByText("No items yet")).toBeInTheDocument();
  });

  it("renders description when provided", () => {
    render(
      <EmptyState icon={ShoppingBag} title="No items" description="Create one to get started." />,
    );
    expect(screen.getByText("Create one to get started.")).toBeInTheDocument();
  });

  it("does not render description when omitted", () => {
    render(<EmptyState icon={ShoppingBag} title="No items" />);
    expect(screen.queryByText("Create one")).not.toBeInTheDocument();
  });

  it("renders action button when both label and handler provided", async () => {
    const user = userEvent.setup();
    const onAction = vi.fn();
    render(
      <EmptyState icon={ShoppingBag} title="Empty" actionLabel="Add Item" onAction={onAction} />,
    );
    const button = screen.getByText("Add Item");
    await user.click(button);
    expect(onAction).toHaveBeenCalledOnce();
  });

  it("styles the action as outline unless told it is the main step", () => {
    const { rerender } = render(
      <EmptyState icon={ShoppingBag} title="Empty" actionLabel="Add" onAction={() => {}} />,
    );
    expect(screen.getByRole("button", { name: "Add" })).toHaveClass("border");
    rerender(
      <EmptyState
        icon={ShoppingBag}
        title="Empty"
        actionLabel="Add"
        onAction={() => {}}
        actionVariant="default"
      />,
    );
    expect(screen.getByRole("button", { name: "Add" })).toHaveClass("bg-primary");
  });

  it("does not render action button when label is missing", () => {
    render(<EmptyState icon={ShoppingBag} title="Empty" onAction={() => {}} />);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("does not render action button when handler is missing", () => {
    render(<EmptyState icon={ShoppingBag} title="Empty" actionLabel="Add" />);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("renders tips as a list when provided", () => {
    render(<EmptyState icon={ShoppingBag} title="Empty" tips={["First tip", "Second tip"]} />);
    expect(screen.getByText("First tip")).toBeInTheDocument();
    expect(screen.getByText("Second tip")).toBeInTheDocument();
  });

  it("does not render a tips list when tips are omitted or empty", () => {
    render(<EmptyState icon={ShoppingBag} title="Empty" tips={[]} />);
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
  });

  it("applies custom className", () => {
    const { container } = render(
      <EmptyState icon={ShoppingBag} title="Empty" className="my-custom" />,
    );
    expect(container.firstElementChild!.className).toContain("my-custom");
  });
});
