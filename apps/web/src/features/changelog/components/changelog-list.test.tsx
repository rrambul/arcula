import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { renderWithUser } from "@/test-utils";
import type { ChangelogEntry } from "../changelog-data";
import { CHANGELOG } from "../changelog-data";
import { INITIAL_RELEASES } from "../lib/changelog-groups";
import { ChangelogList } from "./changelog-list";

// A fixed history longer than INITIAL_RELEASES, so the "show earlier" button
// shows whatever the real changelog holds.
vi.mock("../changelog-data", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../changelog-data")>();
  const entries: ChangelogEntry[] = Array.from({ length: 12 }, (_, i) => ({
    version: `0.${12 - i}.0-beta.1`,
    date: `2026-${String(12 - Math.floor(i / 2)).padStart(2, "0")}-10`,
    items: [
      i === 11
        ? { type: "added", en: "Initial beta release.", pt: "Primeira versão beta." }
        : { type: "improved", en: `Change number ${12 - i}.`, pt: `Mudança número ${12 - i}.` },
    ],
  }));
  return { ...actual, CHANGELOG: entries };
});

describe("ChangelogList", () => {
  it("shows the latest releases first and the rest behind a button", async () => {
    const { user } = renderWithUser(<ChangelogList />);
    const newest = CHANGELOG[0]!;
    expect(screen.getByText(`v${newest.version}`)).toBeInTheDocument();
    expect(screen.queryByText("v0.1.0-beta.1")).not.toBeInTheDocument();
    expect(screen.getAllByRole("article")).toHaveLength(
      Math.min(INITIAL_RELEASES, CHANGELOG.length),
    );

    await user.click(
      screen.getByRole("button", {
        name: `Show earlier releases (${CHANGELOG.length - INITIAL_RELEASES})`,
      }),
    );
    expect(screen.getByText("v0.1.0-beta.1")).toBeInTheDocument();
    expect(screen.getAllByRole("article")).toHaveLength(CHANGELOG.length);
    expect(screen.queryByRole("button", { name: /show earlier/i })).not.toBeInTheDocument();
  });

  it("puts each release under its month, dated first", () => {
    render(<ChangelogList />);
    const newest = CHANGELOG[0]!;
    const monthLabel = new Intl.DateTimeFormat("en", {
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    }).format(new Date(`${newest.date.slice(0, 7)}-01T00:00:00Z`));
    expect(screen.getAllByRole("heading", { level: 2, name: monthLabel }).length).toBe(1);
    const day = new Intl.DateTimeFormat("en", {
      day: "numeric",
      month: "long",
      timeZone: "UTC",
    }).format(new Date(`${newest.date}T12:00:00Z`));
    expect(screen.getAllByRole("heading", { level: 3, name: day }).length).toBeGreaterThan(0);
  });

  it("lists the changes under type headings, in the locale's copy", async () => {
    const { user } = renderWithUser(<ChangelogList />);
    await user.click(screen.getByRole("button", { name: /show earlier/i }));
    expect(screen.getAllByRole("heading", { level: 4, name: "New" }).length).toBeGreaterThan(0);
    expect(screen.getAllByRole("heading", { level: 4, name: "Improved" }).length).toBeGreaterThan(
      0,
    );
    expect(screen.getByText(/initial beta/i)).toBeInTheDocument();
  });
});
