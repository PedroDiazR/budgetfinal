"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { AppShell } from "@/components/AppShell";
import {
  Account,
  AccountPayload,
  AccountSummary,
  ApiClientError,
  createAccount,
  deleteAccount,
  getAccountSummaries,
  getAccounts,
  updateAccount,
} from "@/lib/apiClient";

export default function AccountsPage() {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [summaries, setSummaries] = useState<AccountSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [type, setType] = useState<"BANK" | "CASH">("BANK");
  const [initialBalance, setInitialBalance] = useState("");

  const [editingId, setEditingId] = useState<number | null>(null);
  const [editingName, setEditingName] = useState("");
  const [editingType, setEditingType] = useState<"BANK" | "CASH">("BANK");
  const [editingInitialBalance, setEditingInitialBalance] = useState("");

  const [submitting, setSubmitting] = useState(false);

  const summaryById = useMemo(() => {
    const map = new Map<number, AccountSummary>();
    summaries.forEach((s) => map.set(s.id, s));
    return map;
  }, [summaries]);

  const loadData = async () => {
    try {
      setError(null);
      setLoading(true);
      const [accs, sums] = await Promise.all([
        getAccounts(),
        getAccountSummaries(),
      ]);
      setAccounts(accs);
      setSummaries(sums);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(err.message);
      } else {
        setError("Failed to load accounts");
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);

    const payload: AccountPayload = {
      name,
      type,
      initial_balance: Number(initialBalance || 0),
    };

    try {
      await createAccount(payload);
      setName("");
      setType("BANK");
      setInitialBalance("");
      await loadData();
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(err.message);
      } else {
        setError("Failed to create account");
      }
    } finally {
      setSubmitting(false);
    }
  };

  const startEdit = (account: Account) => {
    setEditingId(account.id);
    setEditingName(account.name);
    setEditingType(account.type);
    setEditingInitialBalance(String(account.initial_balance));
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditingName("");
    setEditingInitialBalance("");
  };

  const handleEditSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingId) return;
    setSubmitting(true);
    setError(null);

    try {
      await updateAccount(editingId, {
        name: editingName,
        type: editingType,
        initial_balance: Number(editingInitialBalance || 0),
      });
      cancelEdit();
      await loadData();
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(err.message);
      } else {
        setError("Failed to update account");
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm("Delete this account?")) return;
    setSubmitting(true);
    setError(null);

    try {
      await deleteAccount(id);
      await loadData();
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(err.message);
      } else {
        setError("Failed to delete account");
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ProtectedRoute>
      <AppShell>
        <div className="flex items-center justify-between gap-4">
          <h1 className="text-2xl font-semibold">Accounts</h1>
        </div>

        <div className="mt-4 grid gap-6 md:grid-cols-[2fr,1fr]">
          <section className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                Your accounts
              </h2>
              {loading && (
                <span className="text-xs text-slate-500">Loading...</span>
              )}
            </div>

            {error && (
              <p className="mt-2 text-sm text-red-600 dark:text-red-400">
                {error}
              </p>
            )}

            <div className="mt-3 overflow-x-auto">
              <table className="min-w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs text-slate-500 dark:border-slate-800">
                    <th className="px-2 py-2 font-medium">Name</th>
                    <th className="px-2 py-2 font-medium">Type</th>
                    <th className="px-2 py-2 font-medium">Initial</th>
                    <th className="px-2 py-2 font-medium">Current</th>
                    <th className="px-2 py-2 font-medium text-right">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {accounts.map((account) => {
                    const summary = summaryById.get(account.id);
                    if (editingId === account.id) {
                      return (
                        <tr
                          key={account.id}
                          className="border-b border-slate-100 dark:border-slate-800"
                        >
                          <td className="px-2 py-2">
                            <input
                              className="w-full rounded-md border border-slate-300 bg-white px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-900"
                              value={editingName}
                              onChange={(e) => setEditingName(e.target.value)}
                            />
                          </td>
                          <td className="px-2 py-2">
                            <select
                              className="w-full rounded-md border border-slate-300 bg-white px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-900"
                              value={editingType}
                              onChange={(e) =>
                                setEditingType(
                                  e.target.value as "BANK" | "CASH"
                                )
                              }
                            >
                              <option value="BANK">Bank</option>
                              <option value="CASH">Cash</option>
                            </select>
                          </td>
                          <td className="px-2 py-2">
                            <input
                              type="number"
                              className="w-full rounded-md border border-slate-300 bg-white px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-900"
                              value={editingInitialBalance}
                              onChange={(e) =>
                                setEditingInitialBalance(e.target.value)
                              }
                            />
                          </td>
                          <td className="px-2 py-2">
                            {summary ? Number(summary.current_balance).toFixed(2) : "-"}
                          </td>
                          <td className="px-2 py-2 text-right">
                            <form
                              onSubmit={handleEditSubmit}
                              className="inline-flex gap-2"
                            >
                              <button
                                type="submit"
                                disabled={submitting}
                                className="rounded bg-emerald-600 px-2 py-1 text-xs font-medium text-white hover:bg-emerald-700 disabled:opacity-70"
                              >
                                Save
                              </button>
                              <button
                                type="button"
                                onClick={cancelEdit}
                                className="rounded border border-slate-300 px-2 py-1 text-xs text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-800"
                              >
                                Cancel
                              </button>
                            </form>
                          </td>
                        </tr>
                      );
                    }

                    return (
                      <tr
                        key={account.id}
                        className="border-b border-slate-100 text-sm dark:border-slate-800"
                      >
                        <td className="px-2 py-2">{account.name}</td>
                        <td className="px-2 py-2">
                          {account.type === "BANK" ? "Bank" : "Cash"}
                        </td>
                        <td className="px-2 py-2">
                            {Number(account.initial_balance).toFixed(2)}
                        </td>
                        <td className="px-2 py-2">
                            {summary ? Number(summary.current_balance).toFixed(2) : "-"}
                        </td>
                        <td className="px-2 py-2 text-right text-xs">
                          <button
                            onClick={() => startEdit(account)}
                            className="mr-2 rounded border border-slate-300 px-2 py-1 text-xs hover:bg-slate-50 dark:border-slate-600 dark:hover:bg-slate-800"
                          >
                            Edit
                          </button>
                          <button
                            onClick={() => handleDelete(account.id)}
                            className="rounded border border-red-500 px-2 py-1 text-xs text-red-600 hover:bg-red-50 dark:border-red-400 dark:text-red-400 dark:hover:bg-red-950/40"
                          >
                            Delete
                          </button>
                        </td>
                      </tr>
                    );
                  })}

                  {!loading && accounts.length === 0 && (
                    <tr>
                      <td
                        colSpan={5}
                        className="px-2 py-4 text-center text-xs text-slate-500"
                      >
                        No accounts yet. Create your first one on the right.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>

          <section className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-100">
              New account
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Add a bank or cash account with an initial balance.
            </p>

            <form onSubmit={handleCreate} className="mt-4 space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-200">
                  Name
                </label>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 shadow-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-50"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-200">
                  Type
                </label>
                <select
                  value={type}
                  onChange={(e) =>
                    setType(e.target.value as "BANK" | "CASH")
                  }
                  className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 shadow-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-50"
                >
                  <option value="BANK">Bank</option>
                  <option value="CASH">Cash</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-200">
                  Initial balance
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={initialBalance}
                  onChange={(e) => setInitialBalance(e.target.value)}
                  className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 shadow-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-50"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="mt-2 inline-flex w-full items-center justify-center rounded-md bg-emerald-600 px-4 py-2 text-xs font-medium text-white shadow hover:bg-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:ring-offset-2 disabled:opacity-70"
              >
                {submitting ? "Saving..." : "Create account"}
              </button>
            </form>
          </section>
        </div>
      </AppShell>
    </ProtectedRoute>
  );
}
