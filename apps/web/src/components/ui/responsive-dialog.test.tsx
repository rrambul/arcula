import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen } from "@testing-library/react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogFooter,
  DialogTitle,
  DialogDescription,
} from "./responsive-dialog";

import { useIsMobile } from "@/hooks/use-mobile";
const mockUseIsMobile = vi.mocked(useIsMobile);

afterEach(() => {
  vi.clearAllMocks();
});

describe("ResponsiveDialog", () => {
  describe("on desktop (isMobile = false)", () => {
    it("renders Dialog primitives with centered positioning", () => {
      mockUseIsMobile.mockReturnValue(false);

      render(
        <Dialog open>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Test Title</DialogTitle>
              <DialogDescription>Test description</DialogDescription>
            </DialogHeader>
            <p>Form content</p>
            <DialogFooter>
              <button>Save</button>
            </DialogFooter>
          </DialogContent>
        </Dialog>,
      );

      expect(screen.getByText("Test Title")).toBeInTheDocument();
      expect(screen.getByText("Test description")).toBeInTheDocument();
      expect(screen.getByText("Form content")).toBeInTheDocument();
      expect(screen.getByText("Save")).toBeInTheDocument();

      const content = screen.getByText("Form content").closest("[role='dialog']");
      expect(content).toBeInTheDocument();
      expect(content?.className).toContain("translate");
    });
  });

  describe("on mobile (isMobile = true)", () => {
    it("renders Sheet primitives with bottom positioning", () => {
      mockUseIsMobile.mockReturnValue(true);

      render(
        <Dialog open>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Mobile Title</DialogTitle>
            </DialogHeader>
            <p>Mobile form</p>
            <DialogFooter>
              <button>Submit</button>
            </DialogFooter>
          </DialogContent>
        </Dialog>,
      );

      expect(screen.getByText("Mobile Title")).toBeInTheDocument();
      expect(screen.getByText("Mobile form")).toBeInTheDocument();
      expect(screen.getByText("Submit")).toBeInTheDocument();

      const content = screen.getByText("Mobile form").closest("[role='dialog']");
      expect(content).toBeInTheDocument();
      expect(content?.className).toContain("bottom-0");
      expect(content?.className).toContain("max-h-[95dvh]");
      expect(content?.className).toContain("rounded-t-xl");
    });
  });

  describe("open/close behavior", () => {
    it("does not render content when closed", () => {
      mockUseIsMobile.mockReturnValue(false);

      render(
        <Dialog open={false}>
          <DialogContent>
            <p>Hidden content</p>
          </DialogContent>
        </Dialog>,
      );

      expect(screen.queryByText("Hidden content")).not.toBeInTheDocument();
    });

    it("calls onOpenChange when triggered", () => {
      mockUseIsMobile.mockReturnValue(false);
      const onOpenChange = vi.fn();

      render(
        <Dialog open onOpenChange={onOpenChange}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Title</DialogTitle>
            </DialogHeader>
            <p>Content</p>
          </DialogContent>
        </Dialog>,
      );

      const closeButton = screen.getByRole("button", { name: /close/i });
      closeButton.click();
      expect(onOpenChange).toHaveBeenCalledWith(false);
    });
  });

  describe("custom className forwarding", () => {
    it("passes className to DialogContent on desktop", () => {
      mockUseIsMobile.mockReturnValue(false);

      render(
        <Dialog open>
          <DialogContent className="sm:max-w-lg">
            <p>Styled content</p>
          </DialogContent>
        </Dialog>,
      );

      const content = screen.getByText("Styled content").closest("[role='dialog']");
      expect(content?.className).toContain("sm:max-w-lg");
    });

    it("passes className to SheetContent on mobile", () => {
      mockUseIsMobile.mockReturnValue(true);

      render(
        <Dialog open>
          <DialogContent className="custom-class">
            <p>Mobile styled</p>
          </DialogContent>
        </Dialog>,
      );

      const content = screen.getByText("Mobile styled").closest("[role='dialog']");
      expect(content?.className).toContain("custom-class");
      expect(content?.className).toContain("max-h-[95dvh]");
    });
  });
});
