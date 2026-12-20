import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { addMonths, parseMonthString, toMonthString } from "@arcula/shared-utils";

interface MonthValue {
  /** Selected month as a `YYYY-MM` string. */
  month: string;
  setMonth: (month: string) => void;
  prev: () => void;
  next: () => void;
}

const MonthContext = createContext<MonthValue | undefined>(undefined);

/** Shares the selected month across Dashboard + Transactions so they stay in sync. */
export function MonthProvider({ children }: { children: ReactNode }) {
  const [month, setMonth] = useState(() => toMonthString(new Date()));

  const shift = useCallback((delta: number) => {
    setMonth((current) => {
      const { year, month: mon } = parseMonthString(current);
      return toMonthString(addMonths(new Date(year, mon - 1, 1), delta));
    });
  }, []);

  const value = useMemo<MonthValue>(
    () => ({ month, setMonth, prev: () => shift(-1), next: () => shift(1) }),
    [month, shift],
  );

  return <MonthContext.Provider value={value}>{children}</MonthContext.Provider>;
}

export function useMonth(): MonthValue {
  const ctx = useContext(MonthContext);
  if (!ctx) throw new Error("useMonth must be used within MonthProvider");
  return ctx;
}
