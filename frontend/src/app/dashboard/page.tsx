// src/app/dashboard/page.tsx
"use client";

import { useEffect, useState } from "react";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { AppShell } from "@/components/AppShell";
import { ExpensesPieChart } from "@/components/ExpensesPieChart";
import { useAuth } from "@/hooks/useAuth";
import {
  ApiClientError,
  getOverviewReport,
  OverviewReport,
  OverviewCategoryBreakdown,
} from "@/lib/apiClient";

function formatAmount(value: number | string | undefined, fractionDigits = 2) {
  const num = Number(value ?? 0);
  if (Number.isNaN(num)) return "0.00";
  return num.toFixed(fractionDigits);
}

function getCategoryBreakdown(
  report: OverviewReport | null
): OverviewCategoryBreakdown[] {
  if (!report) return [];
  const anyReport = report as any;

  return (
    anyReport.categories ??
    anyReport.breakdown ??
    anyReport.category_breakdown ??
    []
  );
}

export default function DashboardPage() {
  const { user } = useAuth();
  const [report, setReport] = useState<OverviewReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const load = async () => {
      try {
        setError(null);
        setLoading(true);
        const now = new Date();
        const year = now.getFullYear();
        const month = now.getMonth() + 1; // 1-12
        const data = await getOverviewReport(year, month);
        setReport(data);
      } catch (err) {
        if (err instanceof ApiClientError) {
          setError(err.message);
        } else {
          setError("Failed to load dashboard");
        }
      } finally {
        setLoading(false);
      }
    };

    void load();
  }, []);

  const currency = user?.currency ?? "";

  const rawCategories: OverviewCategoryBreakdown[] = report?.per_category ?? [];

  const expenseCategories = rawCategories.filter(
    (item) => Number(item.total_expenses ?? 0) > 0
  );

  const categorizedTotal = expenseCategories.reduce(
    (sum, item) => sum + Number(item.total_expenses ?? 0),
    0
  );

  const totalExpenses = Number(report?.total_expenses ?? 0);

  const uncategorizedTotal = totalExpenses - categorizedTotal;

  const categoriesToShow: OverviewCategoryBreakdown[] =
    uncategorizedTotal > 0
      ? [
          ...expenseCategories,
          {
            category_id: 0,
            name: "Uncategorized",
            color: "#64748b",
            total_incomes: 0,
            total_expenses: uncategorizedTotal,
            net_balance: -uncategorizedTotal,
          },
        ]
      : expenseCategories;

  const chartData = categoriesToShow.map((item) => ({
    label: item.name,
    value: Number(item.total_expenses ?? 0),
    color: item.color ?? "#64748b",
  }));

  return (
    <ProtectedRoute>
      <AppShell>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h1 className="text-2xl font-semibold">Dashboard</h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
              Welcome, {user?.email}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Currency: {currency || "—"}
            </p>
          </div>
          {loading && (
            <span className="text-xs text-slate-500">Loading overview...</span>
          )}
        </div>

        {error && (
          <p className="mt-3 text-sm text-red-600 dark:text-red-400">
            {error}
          </p>
        )}

        {/* Summary cards */}
        <div className="mt-6 grid gap-4 md:grid-cols-3">
          <div className="rounded-xl bg-emerald-50 p-4 text-sm shadow-sm dark:bg-emerald-900/20">
            <p className="text-xs font-medium uppercase tracking-wide text-emerald-700 dark:text-emerald-300">
              Total incomes (this month)
            </p>
            <p
              className="mt-2 text-2xl font-semibold text-emerald-800 dark:text-emerald-200"
              data-testid="dashboard-total-incomes"
            >
              {currency && <span className="mr-1 text-base">{currency}</span>}
              {formatAmount(report?.total_incomes)}
            </p>
          </div>

          <div className="rounded-xl bg-red-50 p-4 text-sm shadow-sm dark:bg-red-900/20">
            <p className="text-xs font-medium uppercase tracking-wide text-red-700 dark:text-red-300">
              Total expenses (this month)
            </p>
            <p
              className="mt-2 text-2xl font-semibold text-red-800 dark:text-red-200"
              data-testid="dashboard-total-expenses"
            >
              {currency && <span className="mr-1 text-base">{currency}</span>}
              {formatAmount(report?.total_expenses)}
            </p>
          </div>

          <div className="rounded-xl bg-slate-900 p-4 text-sm text-slate-50 shadow-sm dark:bg-slate-800">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-300">
              Net balance (this month)
            </p>
            <p
              className="mt-2 text-2xl font-semibold"
              data-testid="dashboard-net-balance"
            >
              {currency && <span className="mr-1 text-base">{currency}</span>}
              {formatAmount(report?.net_balance)}
            </p>
          </div>
        </div>

        {/* Expenses by category */}
        <section className="mt-6 rounded-xl border border-slate-200 bg-white p-4 text-sm shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-100">
            Expenses by category (this month)
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Breakdown of your monthly expenses per category.
          </p>

          {categoriesToShow.length > 0 ? (
            <div className="mt-4 grid gap-6 md:grid-cols-[220px,1fr] items-start">
              <ExpensesPieChart data={chartData} currency={currency} />

              <div className="space-y-2">
                {categoriesToShow.map((item) => {
                  const amountLabel = formatAmount(item.total_expenses);
                  const rowId = item.category_id ?? 0;

                  return (
                    <div
                      key={rowId}
                      data-testid={`category-row-${rowId}`}
                      className="flex items-center justify-between gap-3 rounded-lg border border-slate-100 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-800/60"
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className="inline-block h-3 w-3 rounded-full border border-slate-300 dark:border-slate-600"
                          style={{
                            backgroundColor:
                              item.color ?? "rgba(148,163,184,0.5)",
                          }}
                        />
                        <span className="text-sm text-slate-800 dark:text-slate-100">
                          {item.name}
                        </span>
                      </div>
                      <div
                        className="text-sm font-medium text-red-700 dark:text-red-300"
                        data-testid="category-net"
                      >
                        {currency && (
                          <span className="mr-1 text-xs font-normal text-slate-500 dark:text-slate-400">
                            {currency}
                          </span>
                        )}
                        -{amountLabel}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <p className="mt-4 text-xs text-slate-500 dark:text-slate-400">
              No expenses recorded for this month yet.
            </p>
          )}
        </section>
      </AppShell>
    </ProtectedRoute>
  );
}
