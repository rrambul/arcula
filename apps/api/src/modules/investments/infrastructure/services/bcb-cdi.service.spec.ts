import { Test, TestingModule } from "@nestjs/testing";
import { ConfigService } from "@nestjs/config";
import { BcbCdiService } from "./bcb-cdi.service";
import { CDI_ANNUAL_RATE } from "@arcula/shared-utils";

function configWith(marketRates: string | undefined) {
  return { get: (key: string) => (key === "MARKET_RATES" ? marketRates : undefined) };
}

async function serviceWith(marketRates: string | undefined): Promise<BcbCdiService> {
  const module: TestingModule = await Test.createTestingModule({
    providers: [BcbCdiService, { provide: ConfigService, useValue: configWith(marketRates) }],
  }).compile();
  return module.get<BcbCdiService>(BcbCdiService);
}

describe("BcbCdiService", () => {
  let service: BcbCdiService;
  let fetchSpy: jest.SpiedFunction<typeof global.fetch>;

  beforeEach(async () => {
    service = await serviceWith(undefined);
    fetchSpy = jest.spyOn(global, "fetch");
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  function mockFetchSuccess(valor = "14.84", data = "01/06/2026") {
    fetchSpy.mockImplementation(() => Promise.resolve(Response.json([{ data, valor }])));
  }

  it("fetches rate from BCB API on first call", async () => {
    mockFetchSuccess("14.84", "01/06/2026");

    const result = await service.getCurrentRate();

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(result).toEqual({
      rate: 0.1484,
      date: "01/06/2026",
      isLive: true,
    });
  });

  it("returns cached rate within TTL", async () => {
    mockFetchSuccess();

    await service.getCurrentRate();
    const result = await service.getCurrentRate();

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(result.isLive).toBe(true);
  });

  it("re-fetches when cache expires", async () => {
    const dateNowSpy = jest.spyOn(Date, "now");
    const baseTime = 1000000;

    dateNowSpy.mockReturnValue(baseTime);
    mockFetchSuccess("14.84");
    await service.getCurrentRate();

    dateNowSpy.mockReturnValue(baseTime + 3600_001);
    mockFetchSuccess("15.00");
    const result = await service.getCurrentRate();

    expect(fetchSpy).toHaveBeenCalledTimes(2);
    expect(result.rate).toBe(0.15);
  });

  it("falls back to stale cache on API error", async () => {
    const dateNowSpy = jest.spyOn(Date, "now");
    const baseTime = 1000000;

    dateNowSpy.mockReturnValue(baseTime);
    mockFetchSuccess("14.84", "01/06/2026");
    await service.getCurrentRate();

    dateNowSpy.mockReturnValue(baseTime + 3600_001);
    fetchSpy.mockRejectedValue(new Error("Network error"));
    const result = await service.getCurrentRate();

    expect(result).toEqual({
      rate: 0.1484,
      date: "01/06/2026",
      isLive: false,
    });
  });

  it("falls back to CDI_ANNUAL_RATE constant when no cache and API fails", async () => {
    fetchSpy.mockRejectedValue(new Error("Network error"));

    const result = await service.getCurrentRate();

    expect(result).toEqual({
      rate: CDI_ANNUAL_RATE,
      date: "fallback",
      isLive: false,
    });
  });

  it("handles non-ok response status", async () => {
    fetchSpy.mockImplementation(() => Promise.resolve(new Response(null, { status: 500 })));

    const result = await service.getCurrentRate();

    expect(result).toEqual({
      rate: CDI_ANNUAL_RATE,
      date: "fallback",
      isLive: false,
    });
  });

  describe("getAccumulated (holding-period series)", () => {
    const start = new Date("2025-01-01");
    const end = new Date("2026-01-01");

    function mockSeries(valores: string[]) {
      fetchSpy.mockImplementation(() =>
        Promise.resolve(
          Response.json(valores.map((valor, i) => ({ data: `0${i + 1}/01/2025`, valor }))),
        ),
      );
    }

    it("compounds the CDI daily series (12) over the period", async () => {
      mockSeries(["0.05", "0.05"]);

      const result = await service.getCdiAccumulated(start, end);

      expect(result).not.toBeNull();
      expect(result!.accumulated).toBeCloseTo(0.00100025, 8); // 1.0005^2 - 1
      expect(result!.days).toBe(365);
      expect(result!.isLive).toBe(true);
      const url = fetchSpy.mock.calls[0]![0] as string;
      expect(url).toContain("bcdata.sgs.12");
      expect(url).toContain("dataInicial=01/01/2025");
      expect(url).toContain("dataFinal=01/01/2026");
    });

    it("compounds the IPCA monthly series (433)", async () => {
      mockSeries(["1", "0.5"]);

      const result = await service.getIpcaAccumulated(start, end);

      expect(result!.accumulated).toBeCloseTo(0.01505, 6); // 1.01 * 1.005 - 1
      expect(fetchSpy.mock.calls[0]![0] as string).toContain("bcdata.sgs.433");
    });

    it("caches a range within the TTL", async () => {
      mockSeries(["0.05"]);

      await service.getCdiAccumulated(start, end);
      const second = await service.getCdiAccumulated(start, end);

      expect(fetchSpy).toHaveBeenCalledTimes(1);
      expect(second!.isLive).toBe(true);
    });

    it("returns null when the series has no data for the range", async () => {
      fetchSpy.mockImplementation(() => Promise.resolve(Response.json([])));

      expect(await service.getCdiAccumulated(start, end)).toBeNull();
    });

    it("returns null on API error with no cache", async () => {
      fetchSpy.mockRejectedValue(new Error("Network error"));

      expect(await service.getIpcaAccumulated(start, end)).toBeNull();
    });

    it("falls back to a stale range cache on error", async () => {
      const dateNowSpy = jest.spyOn(Date, "now");
      dateNowSpy.mockReturnValue(1_000_000);
      mockSeries(["0.04"]);
      const first = await service.getCdiAccumulated(start, end);

      dateNowSpy.mockReturnValue(1_000_000 + 6 * 3600_000 + 1); // past the 6h TTL
      fetchSpy.mockRejectedValue(new Error("down"));
      const stale = await service.getCdiAccumulated(start, end);

      expect(stale).not.toBeNull();
      expect(stale!.accumulated).toBeCloseTo(first!.accumulated, 10);
      expect(stale!.isLive).toBe(false);
    });
  });

  describe("MARKET_RATES switch", () => {
    const start = new Date("2025-01-01");
    const end = new Date("2026-01-01");

    it("asks BCB when MARKET_RATES is on", async () => {
      service = await serviceWith("on");
      mockFetchSuccess("14.84", "01/06/2026");

      const result = await service.getCurrentRate();

      expect(fetchSpy).toHaveBeenCalledTimes(1);
      expect(fetchSpy.mock.calls[0]![0] as string).toContain("api.bcb.gov.br");
      expect(result.isLive).toBe(true);
    });

    it.each(["off", "OFF", " Off "])(
      "makes no request and serves the built-in rate when MARKET_RATES is %j",
      async (value) => {
        service = await serviceWith(value);
        mockFetchSuccess();

        const rate = await service.getCurrentRate();
        const cdi = await service.getCdiAccumulated(start, end);
        const ipca = await service.getIpcaAccumulated(start, end);

        expect(fetchSpy).not.toHaveBeenCalled();
        expect(rate).toEqual({ rate: CDI_ANNUAL_RATE, date: "fallback", isLive: false });
        expect(cdi).toBeNull();
        expect(ipca).toBeNull();
      },
    );

    it("refuses to start with a value other than on or off", async () => {
      await expect(serviceWith("of")).rejects.toThrow(/MARKET_RATES must be "on" or "off"/);
    });
  });
});
