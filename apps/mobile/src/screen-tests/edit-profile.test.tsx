import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import { makeProfile, renderWithProviders, useQueryStub } from "../test-utils";

vi.mock("expo-router", () => ({
  router: { push: vi.fn(), back: vi.fn() },
  Redirect: () => null,
  useLocalSearchParams: vi.fn(() => ({})),
}));
vi.mock("@/api/use-finances", () => ({
  useProfile: vi.fn(),
  useUpdateProfile: vi.fn(),
}));
import { useProfile, useUpdateProfile } from "@/api/use-finances";
import EditProfileScreen from "../app/edit-profile";

const update = { mutate: vi.fn(), mutateAsync: vi.fn(async () => ({})), isPending: false };

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(useProfile).mockReturnValue(
    useQueryStub(makeProfile({ displayName: "Ada", currency: "BRL" })) as never,
  );
  vi.mocked(useUpdateProfile).mockReturnValue(update as never);
});

describe("EditProfileScreen", () => {
  it("renders the form prefilled from the profile", () => {
    renderWithProviders(<EditProfileScreen />);
    expect(screen.getByText("Edit profile")).toBeTruthy();
    expect(screen.getByText("Save changes")).toBeTruthy();
    expect(screen.getByDisplayValue("Ada")).toBeTruthy();
  });

  it("submits the updated name and currency", () => {
    renderWithProviders(<EditProfileScreen />);
    fireEvent.change(screen.getByDisplayValue("Ada"), { target: { value: "Grace" } });
    fireEvent.click(screen.getByText("USD"));
    fireEvent.click(screen.getByText("Save changes"));
    expect(update.mutateAsync).toHaveBeenCalledWith({ displayName: "Grace", currency: "USD" });
  });

  it("renders the GBP currency option", () => {
    renderWithProviders(<EditProfileScreen />);
    expect(screen.getByText("GBP")).toBeTruthy();
  });

  it("selects and saves GBP as the currency", () => {
    renderWithProviders(<EditProfileScreen />);
    fireEvent.click(screen.getByText("GBP"));
    fireEvent.click(screen.getByText("Save changes"));
    expect(update.mutateAsync).toHaveBeenCalledWith({ displayName: "Ada", currency: "GBP" });
  });

  it("shows an error message when saving fails", async () => {
    vi.mocked(useUpdateProfile).mockReturnValue({
      mutate: vi.fn(),
      mutateAsync: vi.fn(async () => {
        throw new Error("save failed");
      }),
      isPending: false,
    } as never);
    renderWithProviders(<EditProfileScreen />);
    fireEvent.click(screen.getByText("Save changes"));
    await waitFor(() => expect(screen.getByText("save failed")).toBeTruthy());
  });

  it("defaults to an empty name and BRL when there is no profile", () => {
    vi.mocked(useProfile).mockReturnValue(useQueryStub(undefined) as never);
    renderWithProviders(<EditProfileScreen />);
    fireEvent.click(screen.getByText("Save changes"));
    expect(update.mutateAsync).toHaveBeenCalledWith({ displayName: "", currency: "BRL" });
  });

  it("falls back to BRL when the stored currency is not supported", () => {
    vi.mocked(useProfile).mockReturnValue(
      useQueryStub(makeProfile({ displayName: "Ada", currency: "JPY" })) as never,
    );
    renderWithProviders(<EditProfileScreen />);
    fireEvent.click(screen.getByText("Save changes"));
    expect(update.mutateAsync).toHaveBeenCalledWith({ displayName: "Ada", currency: "BRL" });
  });
});
