import { describe, it, expect, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import LearnPage from "./page";
import { GUIDES } from "@/features/guides";
import enMessages from "../../../../messages/en.json";

describe("LearnPage", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("renders one card per guide, titled like the sidebar and with its whole summary", () => {
    render(<LearnPage />);
    for (const [key, entry] of Object.entries(GUIDES)) {
      const label = (enMessages.nav as Record<string, string>)[key];
      expect(label, `nav.${key}`).toBeDefined();
      expect(screen.getByRole("heading", { level: 3, name: label })).toBeInTheDocument();
      expect(screen.getByText(entry.en.summary)).toBeInTheDocument();
    }
  });

  it("marks a guide already read", () => {
    window.localStorage.setItem("arcula:guides:seen", JSON.stringify(["transactions"]));
    render(<LearnPage />);
    expect(
      screen.getByRole("heading", { level: 3, name: "Transactions Already read" }),
    ).toBeInTheDocument();
  });

  it("links each card to its route with ?guide=<key>", () => {
    render(<LearnPage />);
    const links = screen.getAllByRole("link");
    for (const [key, entry] of Object.entries(GUIDES)) {
      const href = `${entry.route}?guide=${key}`;
      expect(links.some((l) => l.getAttribute("href") === href)).toBe(true);
    }
  });

  it("renders the hub title", () => {
    render(<LearnPage />);
    expect(screen.getByRole("heading", { name: "Learn", level: 1 })).toBeInTheDocument();
  });

  it("hides the explored-everything banner when no guides are seen", () => {
    render(<LearnPage />);
    expect(screen.queryByText(/explored every guide/i)).not.toBeInTheDocument();
  });

  it("shows the explored-everything banner once every guide is seen", () => {
    window.localStorage.setItem("arcula:guides:seen", JSON.stringify(Object.keys(GUIDES)));
    render(<LearnPage />);
    expect(screen.getByText(/explored every guide/i)).toBeInTheDocument();
  });

  it("hides the banner when only some guides are seen", () => {
    const [first] = Object.keys(GUIDES);
    window.localStorage.setItem("arcula:guides:seen", JSON.stringify([first]));
    render(<LearnPage />);
    expect(screen.queryByText(/explored every guide/i)).not.toBeInTheDocument();
  });
});
