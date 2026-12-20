import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { render, screen } from "@testing-library/react";
import { LandingPage, FAQ_NUMBERS } from "./landing-page";
import enMessages from "../../../../messages/en.json";

describe("LandingPage", () => {
  it("renders the hero with sign-up and sign-in calls to action", () => {
    render(<LandingPage />);

    const links = screen.getAllByRole("link");
    expect(links.some((a) => a.getAttribute("href") === "/signup")).toBe(true);
    expect(links.some((a) => a.getAttribute("href") === "/login")).toBe(true);
  });

  it("markets the full product — steps, tour, AI, privacy, Brazil and pricing", () => {
    render(<LandingPage />);

    expect(screen.getByText("Set up in an evening")).toBeInTheDocument();
    expect(screen.getByText("Everything your money needs")).toBeInTheDocument();
    expect(screen.getByText("Your AI co-pilot")).toBeInTheDocument();
    expect(screen.getByText("Your data, your rules")).toBeInTheDocument();
    expect(screen.getByText("Built for Brazil, ready anywhere")).toBeInTheDocument();
    expect(screen.getByText("Free")).toBeInTheDocument();
    expect(screen.getByText("Pro")).toBeInTheDocument();
  });

  it("answers a question in the AI chat preview", () => {
    render(<LandingPage />);

    expect(screen.getByText("How much did I spend on delivery this month?")).toBeInTheDocument();
  });

  it("links every in-page nav anchor to a section that exists", () => {
    const { container } = render(<LandingPage />);

    const anchors = Array.from(container.querySelectorAll('a[href^="#"]'))
      .map((a) => a.getAttribute("href")!)
      .filter((href) => href !== "#main-content");

    expect(anchors.length).toBeGreaterThan(0);
    for (const href of anchors) {
      expect(container.querySelector(href)).not.toBeNull();
    }
  });

  it("offers a skip link to the main content", () => {
    const { container } = render(<LandingPage />);

    expect(screen.getByText("Skip to content")).toBeInTheDocument();
    expect(container.querySelector("#main-content")).not.toBeNull();
  });

  it("does not sell the Pro plan before it exists", () => {
    render(<LandingPage />);

    const pro = screen.getByRole("button", { name: "Coming soon" });
    expect(pro).toBeDisabled();
    // The only sign-up CTA in the pricing pair belongs to the free plan.
    expect(screen.getByText("In the works")).toBeInTheDocument();
  });

  // The landing page is served a trimmed message catalog (lib/route-shell.ts).
  // next/link would navigate client-side, and because the root layout is shared
  // it never re-renders — so the destination inherits the trimmed catalog and
  // sign-in/sign-up render raw keys like "auth.signIn". A rendered <Link> and a
  // plain <a> are identical in the DOM, so this guard reads the source.
  it("links out with plain anchors so leaving the page reloads the catalog", () => {
    // Vitest runs from apps/web.
    const source = readFileSync("src/features/marketing/components/landing-page.tsx", "utf8");

    expect(source).not.toMatch(/from "next\/link"/);
    expect(source).not.toMatch(/<Link[\s>]/);
  });

  it("renders one FAQ entry per question declared for the structured data", () => {
    const { container } = render(<LandingPage />);

    expect(container.querySelectorAll("details")).toHaveLength(FAQ_NUMBERS.length);
    for (const n of FAQ_NUMBERS) {
      const question = enMessages.landing[`faqQ${n}` as keyof typeof enMessages.landing];
      expect(screen.getByText(question)).toBeInTheDocument();
    }
  });
});
