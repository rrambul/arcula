import type { Page, Route } from "@playwright/test";

/**
 * An onboarded user with no data yet, AI off: enough for every page to render.
 * Any other GET answers an empty list. Writes answer 201 with an empty object.
 */
const PROFILE = {
  id: "00000000-0000-0000-0000-000000000001",
  displayName: "Sam",
  currency: "BRL",
  onboardedAt: "2026-06-10T00:00:00.000Z",
  createdAt: "2026-01-01",
  updatedAt: "2026-01-01",
};

const CDI = {
  annualRate: 0.1425,
  invested: 0,
  projectedTotal12m: 0,
  projectedYield12m: 0,
  effectiveRate12m: 0.1425,
  rateDate: "2026-12-01",
  isLive: false,
};

const BY_PATH: [RegExp, unknown][] = [
  [/\/api\/profile$/, PROFILE],
  [
    /\/api\/ai\/status$/,
    {
      enabled: false,
      provider: null,
      endpoint: null,
      local: false,
      models: { fast: null, smart: null, vision: null },
      vision: false,
    },
  ],
  [/\/api\/auth\/me$/, { id: PROFILE.id, email: "test@example.com", role: "ADMIN" }],
  [/\/api\/admin\/settings$/, { signupMode: "INVITE_ONLY" }],
  [
    /\/api\/summary$/,
    {
      month: "2026-12",
      totalIncome: 0,
      totalExpenses: 0,
      totalInvestments: 0,
      balance: 0,
      plannedVsRealized: {
        plannedExpenses: 0,
        realizedExpenses: 0,
        plannedIncome: 0,
        realizedIncome: 0,
        overdueExpenses: 0,
        overdueIncome: 0,
      },
      expensesByCategory: [],
      receivablesByCategory: [],
      budgetGroupSummary: [],
    },
  ],
  [
    /\/api\/investments\/summary$/,
    {
      month: "2026-12",
      totalActive: 0,
      totalPlanned: 0,
      totalAllPlanned: 0,
      projectedTotal: 0,
      activeCount: 0,
      plannedCount: 0,
      allPlannedCount: 0,
      activeCdiYield: CDI,
      plannedCdiYield: CDI,
    },
  ],
];

export async function mockEmptyAccount(page: Page): Promise<void> {
  await page.route("**/api/**", (route: Route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    // Sign-in stays with the mock API server, which owns the session cookie.
    if (path.startsWith("/api/auth/") && path !== "/api/auth/me") return route.fallback();
    if (request.method() !== "GET") {
      return route.fulfill({ status: 201, contentType: "application/json", body: "{}" });
    }
    const body = BY_PATH.find(([pattern]) => pattern.test(path))?.[1] ?? [];
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(body),
    });
  });
}
