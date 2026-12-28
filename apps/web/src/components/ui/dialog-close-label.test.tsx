import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "./dialog";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "./sheet";

// Portuguese catalog instead of the global English mock: the close button's
// name must come from it, not from a hard-coded "Close".
vi.mock("next-intl", async () => {
  const pt: Record<string, Record<string, string>> = (await import("../../../messages/pt-BR.json"))
    .default as never;
  return { useTranslations: (ns: string) => (key: string) => pt[ns]?.[key] ?? key };
});

describe("dialog and sheet close buttons", () => {
  it("names the dialog's close button in the user's language", () => {
    render(
      <Dialog open>
        <DialogContent>
          <DialogTitle>Título</DialogTitle>
          <DialogDescription>Descrição</DialogDescription>
        </DialogContent>
      </Dialog>,
    );
    expect(screen.getByRole("button", { name: "Fechar" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Close" })).not.toBeInTheDocument();
    // 24px target (44px under touch) centred where the 16px icon already sat:
    // right/top shrink by half the growth so the icon does not move.
    expect(screen.getByRole("button", { name: "Fechar" })).toHaveClass(
      "size-6",
      "right-3",
      "top-3",
      "pointer-coarse:size-11",
      "pointer-coarse:right-0.5",
      "pointer-coarse:top-0.5",
      "pointer-coarse:focus-visible:ring-inset",
      "pointer-coarse:focus-visible:ring-offset-0",
    );
  });

  it("names the sheet's close button in the user's language", () => {
    render(
      <Sheet open>
        <SheetContent>
          <SheetTitle>Título</SheetTitle>
          <SheetDescription>Descrição</SheetDescription>
        </SheetContent>
      </Sheet>,
    );
    expect(screen.getByRole("button", { name: "Fechar" })).toHaveClass(
      "size-6",
      "right-3",
      "top-3",
      "pointer-coarse:size-11",
      "pointer-coarse:right-0.5",
      "pointer-coarse:top-0.5",
      "pointer-coarse:focus-visible:ring-inset",
      "pointer-coarse:focus-visible:ring-offset-0",
    );
  });
});
