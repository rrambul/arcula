import { describe, it, expect } from "vitest";
import { makeManagedUser } from "@/test-utils";
import { managedUserName, orderManagedUsers } from "./managed-users";

describe("orderManagedUsers", () => {
  it("puts the admin's own row first, then the rest by join date, without changing the input", () => {
    const late = makeManagedUser({ id: "late", createdAt: "2026-12-01T00:00:00.000Z" });
    const early = makeManagedUser({ id: "early", createdAt: "2026-10-01T00:00:00.000Z" });
    const self = makeManagedUser({ id: "self", createdAt: "2026-11-01T00:00:00.000Z" });
    const input = [late, self, early];
    expect(orderManagedUsers(input, "self").map((u) => u.id)).toEqual(["self", "early", "late"]);
    expect(input.map((u) => u.id)).toEqual(["late", "self", "early"]);
  });

  it("sorts by join date alone while the admin is not known yet", () => {
    const b = makeManagedUser({ id: "b", createdAt: "2026-12-01T00:00:00.000Z" });
    const a = makeManagedUser({ id: "a", createdAt: "2026-10-01T00:00:00.000Z" });
    expect(orderManagedUsers([b, a], null).map((u) => u.id)).toEqual(["a", "b"]);
  });
});

describe("managedUserName", () => {
  it("uses the display name, trimmed", () => {
    expect(managedUserName({ displayName: "  Bia ", email: "bia@example.com" })).toBe("Bia");
  });

  it("falls back to the email's local part for a blank name", () => {
    expect(managedUserName({ displayName: " ", email: "bia@example.com" })).toBe("bia");
  });

  it("falls back to the whole email when it has no local part", () => {
    expect(managedUserName({ displayName: "", email: "@example.com" })).toBe("@example.com");
  });
});
