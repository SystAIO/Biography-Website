"use client";

import { useCallback, useEffect, useState } from "react";
import { ArrowDown, ArrowUp, RefreshCw } from "lucide-react";
import AdminShell from "@/app/components/AdminShell";
import { ToastView, useToast } from "@/app/components/admin/Toast";
import { api } from "@/lib/api";
import type { Category } from "@/lib/types";

type FormState = {
  name: string;
  slug: string;
  description: string;
  isVisible: boolean;
  displayOrder: number;
};

const EMPTY: FormState = { name: "", slug: "", description: "", isVisible: true, displayOrder: 0 };

function slugFrom(name: string): string {
  return name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export default function AdminCategoriesPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [form, setForm] = useState<FormState>(EMPTY);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [slugTouched, setSlugTouched] = useState(false);
  const [saving, setSaving] = useState(false);
  const [moveFor, setMoveFor] = useState<Category | null>(null);
  const [moveTarget, setMoveTarget] = useState("");
  const { toast, showToast, dismissToast } = useToast();

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await api<{ categories: Category[] }>("/admin/categories");
      setCategories(data.categories || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load categories.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  function startEdit(category: Category) {
    setEditingId(category.id);
    setSlugTouched(true);
    setForm({
      name: category.name,
      slug: category.slug,
      description: category.description || "",
      isVisible: Boolean(category.isVisible),
      displayOrder: category.displayOrder ?? 0,
    });
  }

  function resetForm() {
    setEditingId(null);
    setSlugTouched(false);
    setForm(EMPTY);
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (!form.name.trim() || !form.slug.trim()) {
      showToast("Name and slug are required.", "error");
      return;
    }
    setSaving(true);
    try {
      const body = JSON.stringify({
        name: form.name.trim(),
        slug: form.slug.trim(),
        description: form.description.trim(),
        isVisible: form.isVisible,
        displayOrder: Number(form.displayOrder) || 0,
      });
      const data = editingId
        ? await api<{ categories: Category[] }>(`/admin/categories/${editingId}`, { method: "PUT", body })
        : await api<{ categories: Category[] }>("/admin/categories", { method: "POST", body });
      setCategories(data.categories || []);
      showToast(editingId ? "Category updated." : "Category added.");
      resetForm();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not save category.", "error");
    } finally {
      setSaving(false);
    }
  }

  async function toggle(category: Category) {
    try {
      const data = await api<{ categories: Category[] }>(`/admin/categories/${category.id}/toggle`, { method: "POST" });
      setCategories(data.categories || []);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not toggle visibility.", "error");
    }
  }

  async function remove(category: Category, targetId = "") {
    try {
      const data = await api<{ categories: Category[] }>(`/admin/categories/${category.id}`, {
        method: "DELETE",
        body: JSON.stringify({ targetCategoryId: targetId }),
      });
      setCategories(data.categories || []);
      setMoveFor(null);
      setMoveTarget("");
      showToast("Category deleted.");
    } catch (err) {
      const e = err as Error & { needsMove?: boolean; status?: number };
      if (e.needsMove || e.status === 400) {
        setMoveFor(category);
        setMoveTarget("");
        return;
      }
      showToast(e.message || "Could not delete category.", "error");
    }
  }

  async function move(ids: string[]) {
    try {
      const data = await api<{ categories: Category[] }>("/admin/categories/reorder", {
        method: "POST",
        body: JSON.stringify({ ids }),
      });
      setCategories(data.categories || []);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not reorder categories.", "error");
    }
  }

  function reorder(index: number, direction: -1 | 1) {
    const next = [...categories];
    const target = index + direction;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    move(next.map((category) => category.id));
  }

  return (
    <>
      <AdminShell
        title="Categories"
        subtitle="These appear in the public Browse section, the filters and the submission form."
        actions={
          <button type="button" onClick={() => void load()} className="btn btn-outline btn-sm">
            <RefreshCw size={15} aria-hidden="true" /> Refresh
          </button>
        }
      >
        {error ? (
          <div className="card card-pad text-sm text-[#A3301A]">{error}</div>
        ) : (
          <div className="grid gap-6 xl:grid-cols-[minmax(0,1.6fr)_minmax(300px,0.8fr)]">
            <section className="card overflow-hidden">
              <div className="w-full overflow-x-auto">
                <table className="w-full min-w-[620px] text-left text-[13px]">
                  <thead>
                    <tr className="border-b border-line bg-sand/60 text-[11px] uppercase tracking-wide text-muted">
                      <th className="px-5 py-4 font-semibold">Category</th>
                      <th className="px-4 py-4 font-semibold">Slug</th>
                      <th className="px-4 py-4 font-semibold">Biographies</th>
                      <th className="px-4 py-4 font-semibold">Visible</th>
                      <th className="px-4 py-4 font-semibold">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {loading ? (
                      Array.from({ length: 6 }, (_, i) => (
                        <tr key={i}>
                          <td colSpan={5} className="px-5 py-4"><div className="skeleton h-5 w-full" /></td>
                        </tr>
                      ))
                    ) : categories.length === 0 ? (
                      <tr><td colSpan={5} className="px-5 py-10 text-center text-muted">No categories yet. Add one on the right.</td></tr>
                    ) : (
                      categories.map((category, index) => (
                        <tr key={category.id} className="transition hover:bg-paper/60">
                          <td className="px-5 py-4">
                            <span className="text-[11px] font-semibold uppercase tracking-wide text-muted">{category.name}</span>
                          </td>
                          <td className="px-4 py-4 text-muted">{category.slug}</td>
                          <td className="px-4 py-4">{category.biographyCount ?? 0}</td>
                          <td className="px-4 py-4">
                            <button
                              type="button"
                              role="switch"
                              aria-checked={Boolean(category.isVisible)}
                              aria-label={`Toggle visibility of ${category.name}`}
                              onClick={() => void toggle(category)}
                              className={`relative h-6 w-11 rounded-full transition ${category.isVisible ? "bg-success" : "bg-muted/40"}`}
                            >
                              <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${category.isVisible ? "left-[22px]" : "left-0.5"}`} />
                            </button>
                          </td>
                          <td className="px-4 py-4">
                            <div className="flex flex-wrap items-center gap-3">
                              <button type="button" onClick={() => startEdit(category)} className="font-semibold underline underline-offset-2 hover:text-ember">Edit</button>
                              <button type="button" onClick={() => void remove(category)} className="font-semibold text-[#A3301A] underline underline-offset-2 hover:text-ember">Delete</button>
                              <div className="flex gap-1">
                                <button type="button" aria-label={`Move ${category.name} up`} onClick={() => reorder(index, -1)} disabled={index === 0} className="rounded p-1 disabled:opacity-30 hover:bg-sand"><ArrowUp size={14} /></button>
                                <button type="button" aria-label={`Move ${category.name} down`} onClick={() => reorder(index, 1)} disabled={index === categories.length - 1} className="rounded p-1 disabled:opacity-30 hover:bg-sand"><ArrowDown size={14} /></button>
                              </div>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
              <p className="border-t border-line px-5 py-4 text-[12px] text-muted">
                Deleting a category that has biographies asks you to move them to another category first.
              </p>
            </section>

            <section className="card self-start p-6">
              <h2 className="text-[24px]">{editingId ? "Edit category" : "Add category"}</h2>
              <form onSubmit={save} className="mt-5 space-y-4">
                <div>
                  <label className="label" htmlFor="cat-name">Name</label>
                  <input
                    id="cat-name" className="input" placeholder="e.g. Scientists" value={form.name}
                    onChange={(e) => {
                      const name = e.target.value;
                      setForm((f) => ({ ...f, name, slug: slugTouched ? f.slug : slugFrom(name) }));
                    }}
                  />
                </div>
                <div>
                  <label className="label" htmlFor="cat-slug">Slug</label>
                  <input
                    id="cat-slug" className="input" placeholder="scientists" value={form.slug}
                    onChange={(e) => { setSlugTouched(true); setForm((f) => ({ ...f, slug: e.target.value })); }}
                  />
                  <p className="field-hint">Generated from the name. Used in the page address.</p>
                </div>
                <div>
                  <label className="label" htmlFor="cat-desc">Short description</label>
                  <textarea
                    id="cat-desc" className="textarea" rows={3} value={form.description}
                    onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                  />
                </div>
                <div>
                  <label className="label" htmlFor="cat-order">Display order</label>
                  <input
                    id="cat-order" className="input" type="number" value={form.displayOrder}
                    onChange={(e) => setForm((f) => ({ ...f, displayOrder: Number(e.target.value) }))}
                  />
                </div>
                <label className="flex items-center gap-2 text-[13px]">
                  <input
                    type="checkbox" className="h-4 w-4 accent-[#D2411E]" checked={form.isVisible}
                    onChange={(e) => setForm((f) => ({ ...f, isVisible: e.target.checked }))}
                  />
                  Visible on the public site
                </label>
                <div className="flex flex-wrap gap-2 pt-2">
                  <button type="submit" className="btn btn-primary btn-sm" disabled={saving}>
                    {saving ? "Saving…" : "Save category"}
                  </button>
                  {editingId && <button type="button" onClick={resetForm} className="btn btn-outline btn-sm">Cancel</button>}
                </div>
              </form>
            </section>
          </div>
        )}

        {moveFor && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4">
            <div className="card w-full max-w-md p-6" role="dialog" aria-modal="true" aria-label="Move biographies">
              <h2 className="text-[22px]">Move biographies first</h2>
              <p className="mt-2 text-sm text-muted">
                “{moveFor.name}” still has biographies. Choose another category to move them into, then it can be deleted.
              </p>
              <select className="select mt-5" aria-label="Move biographies to" value={moveTarget} onChange={(e) => setMoveTarget(e.target.value)}>
                <option value="">Select a category…</option>
                {categories.filter((c) => c.id !== moveFor.id).map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
              <div className="mt-5 flex justify-end gap-2">
                <button type="button" className="btn btn-outline btn-sm" onClick={() => setMoveFor(null)}>Cancel</button>
                <button
                  type="button" className="btn btn-primary btn-sm" disabled={!moveTarget}
                  onClick={() => void remove(moveFor, moveTarget)}
                >
                  Move and delete
                </button>
              </div>
            </div>
          </div>
        )}
      </AdminShell>
      <ToastView toast={toast} onDismiss={dismissToast} />
    </>
  );
}
