"use client";

import { useLocale, useTranslations } from "next-intl";
import type { Category, Transaction } from "@arcula/shared-types";
import { TransactionStatus, TransactionType } from "@arcula/shared-types";
import { formatCurrency, toCsv } from "@arcula/shared-utils";
import { toReportRow } from "../lib/transactions";
import { csvFormatFor } from "../lib/transaction-export";
import { expensesByCategory, summarizeReport } from "../lib/monthly-report";
import { formatMonthLabel } from "@/lib/month-label";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  IconCopy as Copy,
  IconDots as Dots,
  IconDownload as Download,
  IconFileText as FileText,
  IconPlus as Plus,
  type Icon,
} from "@tabler/icons-react";

/**
 * The page header's actions: one "More actions" menu with the CSV and PDF
 * exports of the whole month (both tabs) and copying the month forward, then
 * the one primary button. Below md the bottom bar's + and the sidebar's quick
 * add open the same form, so the header keeps only the menu there.
 */
export function TransactionHeaderActions({
  month,
  transactions,
  categoryMap,
  statusLabel,
  onCopyMonth,
  onCreate,
}: {
  month: string;
  /** Every transaction of the month, expenses and income alike. */
  transactions: Transaction[] | undefined;
  categoryMap: Map<string, Category>;
  statusLabel: Record<TransactionStatus, string>;
  onCopyMonth: () => void;
  onCreate: () => void;
}) {
  const t = useTranslations("transactions");
  const tc = useTranslations("common");
  const td = useTranslations("dashboard");
  const locale = useLocale();
  const hasRows = !!transactions?.length;

  const rowLabels = {
    categoryMap,
    uncategorized: tc("uncategorized"),
    type: {
      [TransactionType.EXPENSE]: t("typeExpense"),
      [TransactionType.RECEIVABLE]: t("typeReceivable"),
    },
    status: statusLabel,
  };

  function handleExportCsv() {
    const { delimiter, amount } = csvFormatFor(locale);
    const rows = (transactions ?? []).map((tx) => ({
      ...toReportRow(tx, rowLabels),
      amount: amount(tx.amount),
      description: tx.description ?? "",
    }));
    const csv = toCsv(
      rows,
      [
        { key: "date", header: t("formDate") },
        { key: "title", header: t("formTitle") },
        { key: "category", header: t("formCategory") },
        { key: "type", header: t("formType") },
        { key: "status", header: t("formStatus") },
        { key: "amount", header: t("formAmount") },
        { key: "description", header: t("formDescription") },
      ],
      { delimiter },
    );
    const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = t("csvFileName", { month });
    link.click();
    URL.revokeObjectURL(url);
  }

  async function handleExportPdf() {
    const { downloadMonthlyReportPdf } = await import("../lib/monthly-report-pdf");
    // Totals come from the printed rows, so the figures and the ledger always agree.
    const rows = (transactions ?? []).map((tx) => toReportRow(tx, rowLabels));
    const totals = summarizeReport(rows);
    const overdue = [
      totals.overdueExpenseCount > 0 &&
        t("reportOverdueExpenses", {
          amount: formatCurrency(totals.overdueExpenses),
          count: totals.overdueExpenseCount,
        }),
      totals.overdueIncomeCount > 0 &&
        t("reportOverdueIncome", {
          amount: formatCurrency(totals.overdueIncome),
          count: totals.overdueIncomeCount,
        }),
    ].filter((note): note is string => !!note);
    const generated = new Intl.DateTimeFormat(locale, {
      dateStyle: "short",
      timeStyle: "short",
    }).format(new Date());

    downloadMonthlyReportPdf({
      month,
      fileName: t("pdfFileName", { month }),
      locale,
      rows,
      totals,
      categories: expensesByCategory(rows, t("reportOthers")),
      labels: {
        title: t("monthlyReport"),
        month: formatMonthLabel(month, locale),
        rowCount: t("reportRowCount", { count: rows.length }),
        income: tc("income"),
        expenses: tc("expenses"),
        balance: td("balance"),
        receivedSoFar: t("receivedSoFar", { amount: formatCurrency(totals.receivedIncome) }),
        paidSoFar: t("paidSoFar", { amount: formatCurrency(totals.paidExpenses) }),
        realizedSoFar: td("realizedSoFar", { amount: formatCurrency(totals.realizedBalance) }),
        overdueNote: overdue.length > 0 ? overdue.join(" · ") : undefined,
        savedNote:
          totals.savedExpenses > 0
            ? t("reportSavedNote", { amount: formatCurrency(totals.savedExpenses) })
            : undefined,
        byCategory: t("reportByCategory"),
        transactions: t("reportTransactions"),
        date: t("formDate"),
        description: t("formTitle"),
        category: t("formCategory"),
        status: t("formStatus"),
        amount: t("formAmount"),
        total: td("balance"),
        empty: t("reportEmpty"),
        generatedAt: tc("generatedAt", { date: generated }),
      },
    });
  }

  const monthActions: { icon: Icon; label: string; onSelect: () => void }[] = [
    { icon: Download, label: t("exportCsv"), onSelect: handleExportCsv },
    { icon: FileText, label: t("exportPdf"), onSelect: () => void handleExportPdf() },
    { icon: Copy, label: t("copyToNextMonth"), onSelect: onCopyMonth },
  ];

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" size="sm" className="h-9 px-3" disabled={!hasRows}>
            <Dots aria-hidden className="h-4 w-4 sm:mr-2" />
            <span className="sr-only sm:not-sr-only">{t("moreActions")}</span>
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {monthActions.map(({ icon: ActionIcon, label, onSelect }) => (
            <DropdownMenuItem key={label} onSelect={onSelect}>
              <ActionIcon aria-hidden />
              {label}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
      <Button onClick={onCreate} size="sm" className="hidden h-9 md:inline-flex">
        <Plus aria-hidden className="mr-2 h-4 w-4" />
        {t("addTransaction")}
      </Button>
    </>
  );
}
