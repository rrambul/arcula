"use client";

import { useId } from "react";
import { useTranslations } from "next-intl";
import { Controller, type Control, type UseFormRegister } from "react-hook-form";
import { Liquidity, BenchmarkType } from "@arcula/shared-types";
import { IconChevronDown as ChevronDown } from "@tabler/icons-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { fromOptionalDateInput, toOptionalDateInputValue } from "@/lib/date-input";
import { cn } from "@/lib/utils";
import { nullableNumber, nullableString, type InvestmentFormInput } from "../lib/investment-form";

/**
 * The optional position details (institution, liquidity, maturity, quantity,
 * unit price and benchmark), folded behind "More details" so a new position
 * asks for six fields, not twelve. Folded fields keep their values.
 */
export function InvestmentFormPositionFields({
  register,
  control,
  open,
  onToggle,
}: {
  register: UseFormRegister<InvestmentFormInput>;
  control: Control<InvestmentFormInput>;
  open: boolean;
  onToggle: () => void;
}) {
  const t = useTranslations("investments");
  const panelId = useId();

  return (
    <div className="rounded-md border">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        className="flex min-h-11 w-full items-center justify-between gap-2 rounded-md px-3 text-left text-sm font-medium transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        onClick={onToggle}
      >
        {t("formMoreDetails")}
        <ChevronDown
          aria-hidden
          className={cn("h-4 w-4 shrink-0 motion-safe:transition-transform", open && "rotate-180")}
        />
      </button>
      {/* The panel stays in the DOM (hidden) so aria-controls always points at it. */}
      <div id={panelId} hidden={!open} className="space-y-4 border-t px-3 pb-3 pt-3">
        {open && (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="institution">{t("formInstitution")}</Label>
                <Input
                  id="institution"
                  placeholder={t("formInstitutionPlaceholder")}
                  {...register("institution", { setValueAs: nullableString })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="liquidity">{t("formLiquidity")}</Label>
                <Select id="liquidity" {...register("liquidity", { setValueAs: nullableString })}>
                  <option value="">{t("liquidityNone")}</option>
                  <option value={Liquidity.DAILY}>{t("liquidityDaily")}</option>
                  <option value={Liquidity.AT_MATURITY}>{t("liquidityAtMaturity")}</option>
                </Select>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="maturityDate">{t("formMaturityDate")}</Label>
                <Controller
                  name="maturityDate"
                  control={control}
                  render={({ field }) => (
                    <Input
                      id="maturityDate"
                      type="date"
                      name={field.name}
                      value={toOptionalDateInputValue(field.value)}
                      onChange={(e) => field.onChange(fromOptionalDateInput(e.target.value))}
                      onBlur={field.onBlur}
                    />
                  )}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="quantity">{t("formQuantity")}</Label>
                <Input
                  id="quantity"
                  type="number"
                  step="any"
                  min="0"
                  placeholder="0"
                  {...register("quantity", { setValueAs: nullableNumber })}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="unitPrice">{t("formUnitPrice")}</Label>
              <Input
                id="unitPrice"
                type="number"
                step="any"
                min="0"
                placeholder={t("formCurrentValuePlaceholder")}
                {...register("unitPrice", { setValueAs: nullableNumber })}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="benchmarkType">{t("formBenchmark")}</Label>
                <Select
                  id="benchmarkType"
                  {...register("benchmarkType", { setValueAs: nullableString })}
                >
                  <option value="">{t("benchmarkNone")}</option>
                  <option value={BenchmarkType.CDI}>{t("benchmarkCdi")}</option>
                  <option value={BenchmarkType.IPCA}>{t("benchmarkIpca")}</option>
                  <option value={BenchmarkType.PREFIXED}>{t("benchmarkPrefixed")}</option>
                  <option value={BenchmarkType.IBOV}>{t("benchmarkIbov")}</option>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="benchmarkValue">{t("formBenchmarkValue")}</Label>
                <Input
                  id="benchmarkValue"
                  type="number"
                  step="any"
                  min="0"
                  placeholder={t("formBenchmarkValuePlaceholder")}
                  {...register("benchmarkValue", { setValueAs: nullableNumber })}
                />
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
