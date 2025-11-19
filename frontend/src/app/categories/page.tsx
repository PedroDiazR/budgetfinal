"use client";

import { FormEvent, useEffect, useState } from "react";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { AppShell } from "@/components/AppShell";
import {
  ApiClientError,
  Category,
  CategoryPayload,
  createCategory,
  deleteCategory,
  getCategories,
  updateCategory,
} from "@/lib/apiClient";

export default function CategoriesPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [color, setColor] = useState("#16a34a");

  const [editingId, setEditingId] = useState<number | null>(null);
  const [editingName, setEditingName] = useState("");
  const [editingColor, setEditingColor] = useState("#16a34a");

  const [submitting, setSubmitting] = useState(false);

  const loadData = async () => {
    try {
      setError(null);
      setLoading(true);
      const data = await getCategories();
      setCategories(data);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(err.message);
      } else {
        setError("Failed to load categories");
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

    const payload: CategoryPayload = { name, color };

    try {
      await createCategory(payload);
      setName("");
      setColor("#16a34a");
      await loadData();
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(err.message);
      } else {
        setError("Failed to create category");
      }
    } finally {
      setSubmitting(false);
    }
  };

  const startEdit = (category: Category) => {
    setEditingId(category.id);
    setEditingName(category.name);
    setEditingColor(category.color);
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditingName("");
    setEditingColor("#16a34a");
  };

  const handleEditSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingId) return;

    setSubmitting(true);
    setError(null);

    try {
      await updateCategory(editingId, {
        name: editingName,
        color: editingColor,
      });
      cancelEdit();
      await loadData();
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(err.message);
      } else {
        setError("Failed to update category");
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm("Delete this category?")) return;
    setSubmitting(true);
    setError(null);

    try {
      await deleteCategory(id);
      await loadData();
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(err.message);
      } else {
        setError("Failed to delete category");
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ProtectedRoute>
      <AppShell>
        <div className="flex items-center justify-between gap-4">
          <h1 className="text-2xl font-semibold">Categories</h1>
        </div>

        <div className="mt-4 grid gap-6 md:grid-cols-[2fr,1fr]">
          <section className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                Your categories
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

            <ul className="mt-3 space-y-2 text-sm">
              {categories.map((category) => {
                if (editingId === category.id) {
                  return (
                    <li
                      key={category.id}
                      className="flex items-center justify-between gap-3 rounded-md border border-slate-200 p-2 dark:border-slate-700"
                    >
                      <form
                        onSubmit={handleEditSubmit}
                        className="flex flex-1 items-center gap-2"
                      >
                        <span
                          className="inline-block h-4 w-4 rounded-full border border-slate-300"
                          style={{ backgroundColor: editingColor }}
                        />
                        <input
                          className="flex-1 rounded-md border border-slate-300 bg-white px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-900"
                          value={editingName}
                          onChange={(e) => setEditingName(e.target.value)}
                        />
                        <input
                          type="color"
                          className="h-8 w-10 cursor-pointer rounded-md border border-slate-300 bg-transparent p-0 dark:border-slate-700"
                          value={editingColor}
                          onChange={(e) => setEditingColor(e.target.value)}
                        />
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
                    </li>
                  );
                }

                return (
                  <li
                    key={category.id}
                    className="flex items-center justify-between gap-3 rounded-md border border-slate-200 p-2 dark:border-slate-700"
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className="inline-block h-4 w-4 rounded-full border border-slate-300"
                        style={{ backgroundColor: category.color }}
                      />
                      <span>{category.name}</span>
                    </div>
                    <div className="text-xs">
                      <button
                        className="mr-2 rounded border border-slate-300 px-2 py-1 hover:bg-slate-50 dark:border-slate-600 dark:hover:bg-slate-800"
                        onClick={() => startEdit(category)}
                      >
                        Edit
                      </button>
                      <button
                        className="rounded border border-red-500 px-2 py-1 text-red-600 hover:bg-red-50 dark:border-red-400 dark:text-red-400 dark:hover:bg-red-950/40"
                        onClick={() => handleDelete(category.id)}
                      >
                        Delete
                      </button>
                    </div>
                  </li>
                );
              })}

              {!loading && categories.length === 0 && (
                <li className="py-4 text-center text-xs text-slate-500">
                  No categories yet. Create one on the right.
                </li>
              )}
            </ul>
          </section>

          <section className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-100">
              New category
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Create a category to organize your expenses and incomes.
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
                  Color
                </label>
                <div className="mt-1 flex items-center gap-2">
                  <input
                    type="color"
                    value={color}
                    onChange={(e) => setColor(e.target.value)}
                    className="h-9 w-10 cursor-pointer rounded-md border border-slate-300 bg-transparent p-0 dark:border-slate-700"
                  />
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    {color}
                  </span>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="mt-2 inline-flex w-full items-center justify-center rounded-md bg-emerald-600 px-4 py-2 text-xs font-medium text-white shadow hover:bg-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:ring-offset-2 disabled:opacity-70"
              >
                {submitting ? "Saving..." : "Create category"}
              </button>
            </form>
          </section>
        </div>
      </AppShell>
    </ProtectedRoute>
  );
}
