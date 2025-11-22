"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { AppShell } from "@/components/AppShell";
import {
  Account,
  ApiClientError,
  Category,
  createTransaction,
  getAccounts,
  getCategories,
  getTransactions,
  Transaction,
  TransactionPayload,
  TransactionType,
  updateTransaction,
  deleteTransaction, 
} from "@/lib/apiClient";


interface FilterState {
  start_date: string;
  end_date: string;
  account_id: string;
  category_id: string;
  type: "" | TransactionType;
}


export default function TransactionsPageClient() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [accounts, setAccounts] = useState<Account[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [filters, setFilters] = useState<FilterState>(() => ({
    start_date: searchParams.get("start_date") ?? "",
    end_date: searchParams.get("end_date") ?? "",
    account_id: searchParams.get("account_id") ?? "",
    category_id: searchParams.get("category_id") ?? "",
    type: (searchParams.get("type") as TransactionType | null) ?? "",
  }));

  const [creating, setCreating] = useState(false);
  const [createAccountId, setCreateAccountId] = useState("");
  const [createCategoryId, setCreateCategoryId] = useState("");
  const [createType, setCreateType] = useState<TransactionType>("EXPENSE");
  const [createAmount, setCreateAmount] = useState("");
  const [createDate, setCreateDate] = useState("");
  const [createDescription, setCreateDescription] = useState("");

  const [editingId, setEditingId] = useState<number | null>(null);
  const [editingCategoryId, setEditingCategoryId] = useState("");
  const [editingType, setEditingType] = useState<TransactionType>("EXPENSE");
  const [editingAmount, setEditingAmount] = useState("");
  const [editingDescription, setEditingDescription] = useState("");
  const [updating, setUpdating] = useState(false);  

  const accountById = useMemo(() => {
    const map = new Map<number, Account>();
    accounts.forEach((a) => map.set(a.id, a));
    return map;
  }, [accounts]);

  const categoryById = useMemo(() => {
    const map = new Map<number, Category>();
    categories.forEach((c) => map.set(c.id, c));
    return map;
  }, [categories]);

  const syncUrl = (nextFilters: FilterState) => {
    const params = new URLSearchParams();
    if (nextFilters.start_date) params.set("start_date", nextFilters.start_date);
    if (nextFilters.end_date) params.set("end_date", nextFilters.end_date);
    if (nextFilters.account_id) params.set("account_id", nextFilters.account_id);
    if (nextFilters.category_id)
      params.set("category_id", nextFilters.category_id);
    if (nextFilters.type) params.set("type", nextFilters.type);
    const query = params.toString();
    router.push(query ? `/transactions?${query}` : "/transactions");
  };

  const loadData = async (applyFilters: FilterState) => {
    try {
      setError(null);
      setLoading(true);
      const [accs, cats, txs] = await Promise.all([
        getAccounts(),
        getCategories(),
        getTransactions({
          start_date: applyFilters.start_date || undefined,
          end_date: applyFilters.end_date || undefined,
          account_id: applyFilters.account_id || undefined,
          category_id: applyFilters.category_id || undefined,
          type: (applyFilters.type || undefined) as TransactionType | undefined,
        }),
      ]);
      setAccounts(accs);
      setCategories(cats);
      setTransactions(txs);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(err.message);
      } else {
        setError("Failed to load transactions");
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData(filters);
  }, []); // initial load

  const handleFilterChange = (partial: Partial<FilterState>) => {
    const next = { ...filters, ...partial };
    setFilters(next);
  };

  const handleApplyFilters = (e: FormEvent) => {
    e.preventDefault();
    syncUrl(filters);
    void loadData(filters);
  };

  const handleClearFilters = () => {
    const cleared: FilterState = {
      start_date: "",
      end_date: "",
      account_id: "",
      category_id: "",
      type: "",
    };
    setFilters(cleared);
    syncUrl(cleared);
    void loadData(cleared);
  };

    const startEdit = (tx: Transaction) => {
    setEditingId(tx.id);
    setEditingCategoryId(tx.category ? String(tx.category) : "");
    setEditingType(tx.type);
    setEditingAmount(String(tx.amount));
    setEditingDescription(tx.description || "");
    };

    const cancelEdit = () => {
    setEditingId(null);
    setEditingCategoryId("");
    setEditingType("EXPENSE");
    setEditingAmount("");
    setEditingDescription("");
    };

    const handleEditSave = async () => {
    if (!editingId) return;

    setUpdating(true);
    setError(null);

    try {
        await updateTransaction(editingId, {
        category: editingCategoryId ? Number(editingCategoryId) : null,
        type: editingType,
        amount: Number(editingAmount || 0),
        description: editingDescription || "",
        });

        cancelEdit();
        await loadData(filters);
    } catch (err) {
        if (err instanceof ApiClientError) {
        setError(err.message);
        } else {
        setError("Failed to update transaction");
        }
    } finally {
        setUpdating(false);
    }
    };

    const handleDelete = async (id: number) => {
    if (!confirm("Delete this transaction?")) return;

    setUpdating(true);
    setError(null);

    try {
        await deleteTransaction(id);
        await loadData(filters);
    } catch (err) {
        if (err instanceof ApiClientError) {
        setError(err.message);
        } else {
        setError("Failed to delete transaction");
        }
    } finally {
        setUpdating(false);
    }
    };


  const handleCreateTransaction = async (e: FormEvent) => {
    e.preventDefault();
    setCreating(true);
    setError(null);

    const payload: TransactionPayload = {
      account: Number(createAccountId),
      category: createCategoryId ? Number(createCategoryId) : null,
      type: createType,
      amount: Number(createAmount || 0),
      date: createDate || new Date().toISOString(),
      description: createDescription || "",
    };

    try {
      await createTransaction(payload);
      setCreateAmount("");
      setCreateDate("");
      setCreateDescription("");
      setCreateCategoryId("");
      void loadData(filters);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(err.message);
      } else {
        setError("Failed to create transaction");
      }
    } finally {
      setCreating(false);
    }
  };

  return (
    <ProtectedRoute>
      <AppShell>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h1 className="text-2xl font-semibold">Transactions</h1>
          {loading && (
            <span className="text-xs text-slate-500">Loading...</span>
          )}
        </div>

        {error && (
          <p className="mt-2 text-sm text-red-600 dark:text-red-400">
            {error}
          </p>
        )}

        <section className="mt-4 rounded-lg border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-100">
            Filters
          </h2>

          <form
            onSubmit={handleApplyFilters}
            className="mt-3 grid gap-3 text-xs md:grid-cols-5"
          >
            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-200">
                Start date
              </label>
              <input
                type="date"
                value={filters.start_date}
                onChange={(e) =>
                  handleFilterChange({ start_date: e.target.value })
                }
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2 py-1 text-xs text-slate-900 shadow-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-50"
              />
            </div>

            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-200">
                End date
              </label>
              <input
                type="date"
                value={filters.end_date}
                onChange={(e) =>
                  handleFilterChange({ end_date: e.target.value })
                }
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2 py-1 text-xs text-slate-900 shadow-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-50"
              />
            </div>

            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-200">
                Account
              </label>
              <select
                value={filters.account_id}
                onChange={(e) =>
                  handleFilterChange({ account_id: e.target.value })
                }
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2 py-1 text-xs text-slate-900 shadow-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-50"
              >
                <option value="">All</option>
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-200">
                Category
              </label>
              <select
                value={filters.category_id}
                onChange={(e) =>
                  handleFilterChange({ category_id: e.target.value })
                }
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2 py-1 text-xs text-slate-900 shadow-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-50"
              >
                <option value="">All</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-200">
                Type
              </label>
              <select
                value={filters.type}
                onChange={(e) =>
                  handleFilterChange({
                    type: e.target.value as "" | TransactionType,
                  })
                }
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2 py-1 text-xs text-slate-900 shadow-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-50"
              >
                <option value="">All</option>
                <option value="INCOME">Income</option>
                <option value="EXPENSE">Expense</option>
              </select>
            </div>

            <div className="col-span-full mt-2 flex justify-end gap-2">
              <button
                type="button"
                onClick={handleClearFilters}
                className="rounded border border-slate-300 px-3 py-1 text-xs text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Clear
              </button>
              <button
                type="submit"
                className="rounded bg-emerald-600 px-3 py-1 text-xs font-medium text-white hover:bg-emerald-700"
              >
                Apply
              </button>
            </div>
          </form>
        </section>

        <section className="mt-4 grid gap-6 md:grid-cols-[2fr,1fr]">
          <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-100">
              Transactions
            </h2>
            <div className="mt-3 overflow-x-auto">
              <table className="min-w-full text-left text-xs">
                <thead>
                    <tr className="border-b border-slate-200 text-[11px] uppercase tracking-wide text-slate-500 dark:border-slate-800">
                    <th className="px-2 py-2 font-medium">Date</th>
                    <th className="px-2 py-2 font-medium">Account</th>
                    <th className="px-2 py-2 font-medium">Category</th>
                    <th className="px-2 py-2 font-medium">Type</th>
                    <th className="px-2 py-2 font-medium text-right">Amount</th>
                    <th className="px-2 py-2 font-medium">Description</th>
                    <th className="px-2 py-2 font-medium text-right">Actions</th>
                    </tr>
                </thead>
                <tbody>
                    {transactions.map((tx) => {
                    const account = accountById.get(tx.account);
                    const category =
                        tx.category != null ? categoryById.get(tx.category) : null;
                    const isIncome = tx.type === "INCOME";

                    // editing row
                    if (editingId === tx.id) {
                        return (
                        <tr
                            key={tx.id}
                            className="border-b border-slate-100 text-xs dark:border-slate-800"
                        >
                            <td className="px-2 py-2">
                            {new Date(tx.date).toLocaleDateString()}
                            </td>
                            <td className="px-2 py-2">
                            {account ? account.name : "-"}
                            </td>
                            <td className="px-2 py-2">
                            <select
                                value={editingCategoryId}
                                onChange={(e) => setEditingCategoryId(e.target.value)}
                                className="w-full rounded-md border border-slate-300 bg-white px-2 py-1 text-xs text-slate-900 shadow-sm outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-50"
                            >
                                <option value="">Uncategorized</option>
                                {categories.map((c) => (
                                <option key={c.id} value={c.id}>
                                    {c.name}
                                </option>
                                ))}
                            </select>
                            </td>
                            <td className="px-2 py-2">
                            <select
                                value={editingType}
                                onChange={(e) =>
                                setEditingType(e.target.value as TransactionType)
                                }
                                className="w-full rounded-md border border-slate-300 bg-white px-2 py-1 text-xs text-slate-900 shadow-sm outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-50"
                            >
                                <option value="INCOME">Income</option>
                                <option value="EXPENSE">Expense</option>
                            </select>
                            </td>
                            <td className="px-2 py-2">
                            <input
                                type="number"
                                step="0.01"
                                value={editingAmount}
                                onChange={(e) => setEditingAmount(e.target.value)}
                                className="w-full rounded-md border border-slate-300 bg-white px-2 py-1 text-xs text-slate-900 shadow-sm outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-50"
                            />
                            </td>
                            <td className="px-2 py-2">
                            <input
                                value={editingDescription}
                                onChange={(e) => setEditingDescription(e.target.value)}
                                className="w-full rounded-md border border-slate-300 bg-white px-2 py-1 text-xs text-slate-900 shadow-sm outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-50"
                            />
                            </td>
                            <td className="px-2 py-2 text-right text-[11px]">
                            <button
                                onClick={handleEditSave}
                                disabled={updating}
                                className="mr-2 rounded bg-emerald-600 px-2 py-1 text-[11px] font-medium text-white hover:bg-emerald-700 disabled:opacity-70"
                            >
                                Save
                            </button>
                            <button
                                type="button"
                                onClick={cancelEdit}
                                className="rounded border border-slate-300 px-2 py-1 text-[11px] text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-800"
                            >
                                Cancel
                            </button>
                            </td>
                        </tr>
                        );
                    }
                    return (
                        <tr
                        key={tx.id}
                        className="border-b border-slate-100 text-xs dark:border-slate-800"
                        >
                        <td className="px-2 py-2">
                            {new Date(tx.date).toLocaleDateString()}
                        </td>
                        <td className="px-2 py-2">
                            {account ? account.name : "-"}
                        </td>
                        <td className="px-2 py-2">
                            {category ? (
                            <span className="inline-flex items-center gap-1">
                                <span
                                className="inline-block h-2 w-2 rounded-full"
                                style={{ backgroundColor: category.color }}
                                />
                                {category.name}
                            </span>
                            ) : (
                            <span className="text-slate-400">Uncategorized</span>
                            )}
                        </td>
                        <td className="px-2 py-2">
                            {isIncome ? (
                            <span className="rounded bg-emerald-100 px-2 py-0.5 text-[11px] font-medium text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300">
                                Income
                            </span>
                            ) : (
                            <span className="rounded bg-red-100 px-2 py-0.5 text-[11px] font-medium text-red-700 dark:bg-red-900/40 dark:text-red-300">
                                Expense
                            </span>
                            )}
                        </td>
                        <td className="px-2 py-2 text-right">
                            <span
                            className={
                                "font-medium " +
                                (isIncome
                                ? "text-emerald-600 dark:text-emerald-300"
                                : "text-red-600 dark:text-red-300")
                            }
                            >
                            {isIncome ? "+" : "-"}
                            {Number(tx.amount).toFixed(2)}
                            </span>
                        </td>
                        <td className="px-2 py-2">
                            {tx.description || (
                            <span className="text-slate-400">—</span>
                            )}
                        </td>
                        <td className="px-2 py-2 text-right text-[11px]">
                            <button
                            className="mr-2 rounded border border-slate-300 px-2 py-1 hover:bg-slate-50 dark:border-slate-600 dark:hover:bg-slate-800"
                            onClick={() => startEdit(tx)}
                            >
                            Edit
                            </button>
                            <button
                            className="rounded border border-red-500 px-2 py-1 text-red-600 hover:bg-red-50 dark:border-red-400 dark:text-red-400 dark:hover:bg-red-950/40"
                            onClick={() => handleDelete(tx.id)}
                            disabled={updating}
                            >
                            Delete
                            </button>
                        </td>
                        </tr>
                    );
                    })}

                    {!loading && transactions.length === 0 && (
                    <tr>
                        <td
                        colSpan={7}
                        className="px-2 py-4 text-center text-xs text-slate-500"
                        >
                        No transactions for the selected filters.
                        </td>
                    </tr>
                    )}
                </tbody>
                </table>

            </div>
          </div>

          <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-100">
              New transaction
            </h2>

            <form
              onSubmit={handleCreateTransaction}
              className="mt-4 space-y-3 text-xs"
            >
              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-200">
                  Account
                </label>
                <select
                  required
                  value={createAccountId}
                  onChange={(e) => setCreateAccountId(e.target.value)}
                  className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 shadow-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-50"
                >
                  <option value="">Select account</option>
                  {accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-200">
                  Category (optional)
                </label>
                <select
                  value={createCategoryId}
                  onChange={(e) => setCreateCategoryId(e.target.value)}
                  className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 shadow-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-50"
                >
                  <option value="">Uncategorized</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-200">
                    Type
                  </label>
                  <select
                    value={createType}
                    onChange={(e) =>
                      setCreateType(e.target.value as TransactionType)
                    }
                    className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 shadow-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-50"
                  >
                    <option value="INCOME">Income</option>
                    <option value="EXPENSE">Expense</option>
                  </select>
                </div>

                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-200">
                    Amount
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={createAmount}
                    onChange={(e) => setCreateAmount(e.target.value)}
                    className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 shadow-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-50"
                  />
                </div>
              </div>

              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-200">
                  Date
                </label>
                <input
                  type="datetime-local"
                  value={createDate}
                  onChange={(e) => setCreateDate(e.target.value)}
                  className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 shadow-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-50"
                />
              </div>

              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-200">
                  Description (optional)
                </label>
                <input
                  value={createDescription}
                  onChange={(e) => setCreateDescription(e.target.value)}
                  className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 shadow-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-50"
                />
              </div>

              <button
                type="submit"
                disabled={creating}
                className="mt-2 inline-flex w-full items-center justify-center rounded-md bg-emerald-600 px-4 py-2 text-xs font-medium text-white shadow hover:bg-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:ring-offset-2 disabled:opacity-70"
              >
                {creating ? "Saving..." : "Add transaction"}
              </button>
            </form>
          </div>
        </section>
      </AppShell>
    </ProtectedRoute>
  );
}