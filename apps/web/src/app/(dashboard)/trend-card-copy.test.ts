import { describe, it, expect } from "vitest";
import en from "../../../messages/en.json";
import ptBR from "../../../messages/pt-BR.json";

// The home trend card reads GET /api/summary/trend, which starts at the current
// month and runs forward. Its caption once said "last 6 months".
describe("home trend card caption", () => {
  it("describes the current month and the months ahead, in both locales", () => {
    expect(en.dashboard.nextMonthsOverview).toBe("This month and the next 5");
    expect(ptBR.dashboard.nextMonthsOverview).toBe("Este mês e os próximos 5");
  });

  it("no longer carries the backward-looking key", () => {
    expect(en.dashboard).not.toHaveProperty("lastMonthsOverview");
    expect(ptBR.dashboard).not.toHaveProperty("lastMonthsOverview");
  });
});
