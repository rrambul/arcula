import { describe, it, expect, vi, afterEach } from "vitest";
import { useEffect } from "react";
import { renderToString } from "react-dom/server";
import { render, screen } from "@testing-library/react";
import { useLocale } from "next-intl";
import { formatCurrency, setCurrencyConfig } from "@arcula/shared-utils";
import { useQueryStub } from "@/test-utils";
import { CurrencyProvider } from "./currency-provider";

const profileState = vi.hoisted(() => ({ currency: "BRL" }));
vi.mock("@/features/profile", () => ({
  useProfile: () => useQueryStub({ currency: profileState.currency }),
}));

function Amount() {
  return <p>{formatCurrency(1234.5)}</p>;
}

afterEach(() => {
  setCurrencyConfig({ currency: "BRL", locale: "pt-BR" });
  vi.mocked(useLocale).mockReturnValue("en");
  vi.unstubAllGlobals();
});

describe("CurrencyProvider", () => {
  it("formats in the profile's currency and the UI's language", () => {
    profileState.currency = "USD";
    vi.mocked(useLocale).mockReturnValue("pt-BR");
    render(
      <CurrencyProvider>
        <Amount />
      </CurrencyProvider>,
    );
    expect(screen.getByText(/US\$\s?1\.234,50/)).toBeInTheDocument();
  });

  it("goes back to BRL when the profile switches back", () => {
    profileState.currency = "USD";
    vi.mocked(useLocale).mockReturnValue("pt-BR");
    const { rerender } = render(
      <CurrencyProvider>
        <Amount />
      </CurrencyProvider>,
    );
    profileState.currency = "BRL";
    rerender(
      <CurrencyProvider>
        <Amount />
      </CurrencyProvider>,
    );
    expect(screen.getByText(/R\$\s?1\.234,50/)).toBeInTheDocument();
  });

  it("formats right on the first render, with no remount", () => {
    profileState.currency = "BRL";
    vi.mocked(useLocale).mockReturnValue("en");
    const renders: string[] = [];
    let mounts = 0;
    function Probe() {
      renders.push(formatCurrency(1234.5));
      useEffect(() => {
        mounts += 1;
      }, []);
      return null;
    }
    render(
      <CurrencyProvider>
        <Probe />
      </CurrencyProvider>,
    );
    expect(renders[0]).toMatch(/R\$\s?1,234\.50/);
    expect(mounts).toBe(1);
  });

  it("leaves the shared formatter alone on the server, where requests share it", () => {
    profileState.currency = "USD";
    vi.mocked(useLocale).mockReturnValue("en");
    vi.stubGlobal("window", undefined);
    renderToString(
      <CurrencyProvider>
        <Amount />
      </CurrencyProvider>,
    );
    vi.unstubAllGlobals();
    expect(formatCurrency(1234.5)).toMatch(/R\$\s?1\.234,50/);
  });
});
