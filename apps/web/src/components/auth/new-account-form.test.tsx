import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { ApiError } from "@/lib/api-error";
import { NewAccountForm } from "./new-account-form";

function renderForm(
  onCreate = vi.fn().mockResolvedValue(undefined),
  form: "signup" | "setup" = "signup",
) {
  render(
    <NewAccountForm form={form} submitLabel="Go" loadingLabel="Going..." onCreate={onCreate} />,
  );
  return onCreate;
}

function fill({
  name = "Sam",
  email = "a@b.co",
  password = "12345678",
  confirm = "12345678",
  code = undefined as string | undefined,
} = {}) {
  if (code !== undefined) {
    fireEvent.change(screen.getByLabelText("Setup code"), { target: { value: code } });
  }
  fireEvent.change(screen.getByLabelText("Your name"), { target: { value: name } });
  fireEvent.change(screen.getByLabelText("Email"), { target: { value: email } });
  fireEvent.change(screen.getByLabelText("Password"), { target: { value: password } });
  fireEvent.change(screen.getByLabelText("Confirm password"), { target: { value: confirm } });
  fireEvent.click(screen.getByRole("button", { name: "Go" }));
}

describe("NewAccountForm", () => {
  it("hands the trimmed name, the email and the password to onCreate, then stays busy", async () => {
    const onCreate = renderForm();

    fill({ name: "  Sam  ", email: " a@b.co " });

    await waitFor(() =>
      expect(onCreate).toHaveBeenCalledWith({
        setupCode: "",
        displayName: "Sam",
        email: "a@b.co",
        password: "12345678",
      }),
    );
    expect(await screen.findByRole("button", { name: "Going..." })).toBeDisabled();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("leaves validation to the app, with the browser hints for password managers", () => {
    renderForm();

    expect(screen.getByLabelText("Email").closest("form")).toHaveAttribute("novalidate");
    expect(screen.getByLabelText("Your name")).toHaveAttribute("autocomplete", "name");
    expect(screen.getByLabelText("Password")).toHaveAttribute("autocomplete", "new-password");
    expect(screen.getByLabelText("Confirm password")).toHaveAttribute(
      "autocomplete",
      "new-password",
    );
  });

  it("refuses a name past 100 characters", async () => {
    const onCreate = renderForm();

    fill({ name: "x".repeat(101) });

    expect(await screen.findByText("Use 100 characters or fewer.")).toHaveAttribute(
      "id",
      "displayName-error",
    );
    expect(screen.getByLabelText("Your name")).toHaveAttribute("aria-invalid", "true");
    expect(onCreate).not.toHaveBeenCalled();
  });

  it("shows the API's refusal in the app's words, tied to the form, and lets the user retry", async () => {
    const onCreate = renderForm(
      vi.fn().mockRejectedValue(new ApiError("Email already registered", 409, "req-1")),
    );

    fill();

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("An account with this email already exists.");
    expect(alert).toHaveAttribute("id", "signup-error");
    expect(alert.closest("form")).toHaveAttribute("aria-describedby", "signup-error");
    expect(screen.getByLabelText("Email")).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByRole("button", { name: "Go" })).toBeEnabled();
    expect(onCreate).toHaveBeenCalledTimes(1);
  });

  it("reads a status the way its own form does", async () => {
    // 409 means "already set up" on the setup form, not "email taken".
    renderForm(vi.fn().mockRejectedValue(new ApiError("Conflict", 409, null)), "setup");

    fill({ code: "ABCD-EFGH-JKMN" });

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "This install is already set up. Sign in instead.",
    );
    expect(screen.getByLabelText("Email")).not.toHaveAttribute("aria-invalid");
  });

  it("asks for no setup code on sign-up", () => {
    renderForm();

    expect(screen.queryByLabelText("Setup code")).not.toBeInTheDocument();
  });

  it("on setup, asks for the code from the server's log, with a hint", () => {
    renderForm(undefined, "setup");

    const code = screen.getByLabelText("Setup code");
    expect(code).toBeRequired();
    expect(code).toHaveAttribute("autocomplete", "one-time-code");
    expect(code).toHaveAttribute("aria-describedby", "setupCode-hint");
    expect(document.getElementById("setupCode-hint")).toHaveTextContent(/docker compose logs api/);
  });

  it("on setup, refuses to send the form without the code", async () => {
    const onCreate = renderForm(undefined, "setup");

    fill({ code: "   " });

    expect(await screen.findByText("Enter the setup code.")).toHaveAttribute(
      "id",
      "setupCode-error",
    );
    const code = screen.getByLabelText("Setup code");
    expect(code).toHaveAttribute("aria-invalid", "true");
    expect(code).toHaveAttribute("aria-describedby", "setupCode-error");
    expect(onCreate).not.toHaveBeenCalled();
  });

  it("on setup, sends the trimmed code with the account", async () => {
    const onCreate = renderForm(undefined, "setup");

    fill({ name: "Ana", code: "  abcd-efgh-jkmn " });

    await waitFor(() =>
      expect(onCreate).toHaveBeenCalledWith({
        setupCode: "abcd-efgh-jkmn",
        displayName: "Ana",
        email: "a@b.co",
        password: "12345678",
      }),
    );
  });

  it("on setup, reads a 403 as a wrong code and marks the code field", async () => {
    renderForm(vi.fn().mockRejectedValue(new ApiError("Wrong code", 403, null)), "setup");

    fill({ code: "ABCD-EFGH-JKMX" });

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "That setup code is not right. Copy it again from the server's log.",
    );
    expect(screen.getByLabelText("Setup code")).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByLabelText("Email")).not.toHaveAttribute("aria-invalid");
    expect(screen.getByRole("button", { name: "Go" })).toBeEnabled();
  });

  it("says when the server cannot be reached", async () => {
    renderForm(vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));

    fill();

    expect(await screen.findByRole("alert")).toHaveTextContent(/Can't reach the server/);
  });
});
