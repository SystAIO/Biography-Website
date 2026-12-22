"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import AdminShell from "@/app/components/AdminShell";
import { ToastView, useToast } from "@/app/components/admin/Toast";
import { api, patch } from "@/lib/api";

type AptitudeQ = { id: number; code: string; section: string; position: number; question: string; options: string[]; correctIndex: number; isSample: boolean };
type PersonalityQ = { id: number; itemNumber: number; trait: string; text: string; keyDirection: 1 | -1 };

export default function AdminPsychometricQuestionsPage() {
  const [tab, setTab] = useState<"aptitude" | "personality">("aptitude");
  const [aptitude, setAptitude] = useState<AptitudeQ[]>([]);
  const [personality, setPersonality] = useState<PersonalityQ[]>([]);
  const [editingAptitude, setEditingAptitude] = useState<AptitudeQ | null>(null);
  const [editingPersonality, setEditingPersonality] = useState<PersonalityQ | null>(null);
  const [saving, setSaving] = useState(false);
  const { toast, showToast, dismissToast } = useToast();

  const load = useCallback(async () => {
    try {
      const data = await api<{ aptitude: AptitudeQ[]; personality: PersonalityQ[] }>("/admin/psychometric/questions");
      setAptitude(data.aptitude || []);
      setPersonality(data.personality || []);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not load questions.", "error");
    }
  }, [showToast]);

  useEffect(() => { void load(); }, [load]);

  async function saveAptitude() {
    if (!editingAptitude) return;
    setSaving(true);
    try {
      await patch(`/admin/psychometric/questions/aptitude/${editingAptitude.id}`, {
        question: editingAptitude.question,
        options: editingAptitude.options,
        correctIndex: editingAptitude.correctIndex,
      });
      showToast("Question saved.");
      setEditingAptitude(null);
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not save question.", "error");
    } finally {
      setSaving(false);
    }
  }

  async function savePersonality() {
    if (!editingPersonality) return;
    setSaving(true);
    try {
      await patch(`/admin/psychometric/questions/personality/${editingPersonality.id}`, {
        text: editingPersonality.text,
        keyDirection: editingPersonality.keyDirection,
      });
      showToast("Item saved.");
      setEditingPersonality(null);
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not save item.", "error");
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <AdminShell
        title="Test questions & keys"
        subtitle="Admin-only. Questions live in the database — seeding again will not overwrite your edits."
        actions={<Link href="/admin/psychometric" className="btn btn-outline btn-sm">Back to attempts</Link>}
      >
        <div className="mb-5 flex gap-2">
          <button type="button" className={`btn btn-sm ${tab === "aptitude" ? "btn-primary" : "btn-outline"}`} onClick={() => setTab("aptitude")}>
            Aptitude ({aptitude.length})
          </button>
          <button type="button" className={`btn btn-sm ${tab === "personality" ? "btn-primary" : "btn-outline"}`} onClick={() => setTab("personality")}>
            IPIP personality ({personality.length})
          </button>
        </div>

        {tab === "aptitude" ? (
          <section className="card overflow-hidden">
            <div className="w-full overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-[13px]">
                <thead>
                  <tr className="border-b border-line bg-sand/60 text-[11px] uppercase tracking-wide text-muted">
                    <th className="px-4 py-4 font-semibold">Code</th>
                    <th className="px-4 py-4 font-semibold">Section</th>
                    <th className="px-4 py-4 font-semibold">Question</th>
                    <th className="px-4 py-4 font-semibold">Correct answer</th>
                    <th className="px-4 py-4 font-semibold">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {aptitude.map((q) => (
                    <tr key={q.id} className="align-top hover:bg-paper/60">
                      <td className="px-4 py-3 font-medium">{q.code}</td>
                      <td className="px-4 py-3 text-muted">{q.section}</td>
                      <td className="max-w-[420px] px-4 py-3">{q.question}</td>
                      <td className="px-4 py-3 font-semibold text-success">
                        {String.fromCharCode(65 + q.correctIndex)}) {q.options?.[q.correctIndex]}
                      </td>
                      <td className="px-4 py-3">
                        <button type="button" className="font-semibold underline underline-offset-2 hover:text-ember" onClick={() => setEditingAptitude({ ...q, options: [...q.options] })}>Edit</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ) : (
          <section className="card overflow-hidden">
            <div className="w-full overflow-x-auto">
              <table className="w-full min-w-[620px] text-left text-[13px]">
                <thead>
                  <tr className="border-b border-line bg-sand/60 text-[11px] uppercase tracking-wide text-muted">
                    <th className="px-4 py-4 font-semibold">#</th>
                    <th className="px-4 py-4 font-semibold">Trait</th>
                    <th className="px-4 py-4 font-semibold">Item wording</th>
                    <th className="px-4 py-4 font-semibold">Key</th>
                    <th className="px-4 py-4 font-semibold">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {personality.map((q) => (
                    <tr key={q.id} className="hover:bg-paper/60">
                      <td className="px-4 py-3">{q.itemNumber}</td>
                      <td className="px-4 py-3 text-muted">{q.trait}</td>
                      <td className="max-w-[420px] px-4 py-3">{q.text}</td>
                      <td className="px-4 py-3 font-semibold">{q.keyDirection === 1 ? "+ (direct)" : "− (reverse)"}</td>
                      <td className="px-4 py-3">
                        <button type="button" className="font-semibold underline underline-offset-2 hover:text-ember" onClick={() => setEditingPersonality({ ...q })}>Edit</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {editingAptitude && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center overflow-y-auto bg-black/50 p-4">
            <div className="card max-h-[90vh] w-full max-w-xl overflow-y-auto p-6" role="dialog" aria-modal="true" aria-label={`Edit ${editingAptitude.code}`}>
              <h2 className="text-[22px]">Edit {editingAptitude.code}</h2>
              <label className="label mt-5" htmlFor="edit-q">Question</label>
              <textarea id="edit-q" className="textarea" rows={3} value={editingAptitude.question} onChange={(e) => setEditingAptitude({ ...editingAptitude, question: e.target.value })} />
              <p className="label mt-4">Options &amp; correct answer</p>
              <div className="space-y-3">
                {editingAptitude.options.map((option, i) => (
                  <div key={i} className="flex items-center gap-3">
                    <input
                      type="radio" name="correct" aria-label={`Mark option ${String.fromCharCode(65 + i)} correct`}
                      checked={editingAptitude.correctIndex === i}
                      onChange={() => setEditingAptitude({ ...editingAptitude, correctIndex: i })}
                      className="h-4 w-4 accent-[#D2411E]"
                    />
                    <span className="w-5 text-[13px] font-semibold">{String.fromCharCode(65 + i)}</span>
                    <input
                      className="input" value={option}
                      onChange={(e) => {
                        const options = [...editingAptitude.options];
                        options[i] = e.target.value;
                        setEditingAptitude({ ...editingAptitude, options });
                      }}
                    />
                  </div>
                ))}
              </div>
              <div className="mt-6 flex justify-end gap-2">
                <button type="button" className="btn btn-outline btn-sm" onClick={() => setEditingAptitude(null)}>Cancel</button>
                <button type="button" className="btn btn-primary btn-sm" disabled={saving} onClick={() => void saveAptitude()}>{saving ? "Saving…" : "Save question"}</button>
              </div>
            </div>
          </div>
        )}

        {editingPersonality && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4">
            <div className="card w-full max-w-lg p-6" role="dialog" aria-modal="true" aria-label={`Edit IPIP item ${editingPersonality.itemNumber}`}>
              <h2 className="text-[22px]">Edit IPIP item {editingPersonality.itemNumber}</h2>
              <label className="label mt-5" htmlFor="edit-p">Item wording</label>
              <textarea id="edit-p" className="textarea" rows={3} value={editingPersonality.text} onChange={(e) => setEditingPersonality({ ...editingPersonality, text: e.target.value })} />
              <label className="label mt-4" htmlFor="edit-key">Scoring key</label>
              <select id="edit-key" className="select" value={editingPersonality.keyDirection} onChange={(e) => setEditingPersonality({ ...editingPersonality, keyDirection: Number(e.target.value) as 1 | -1 })}>
                <option value={1}>+ (direct)</option>
                <option value={-1}>− (reverse: 6 − value)</option>
              </select>
              <div className="mt-6 flex justify-end gap-2">
                <button type="button" className="btn btn-outline btn-sm" onClick={() => setEditingPersonality(null)}>Cancel</button>
                <button type="button" className="btn btn-primary btn-sm" disabled={saving} onClick={() => void savePersonality()}>{saving ? "Saving…" : "Save item"}</button>
              </div>
            </div>
          </div>
        )}
      </AdminShell>
      <ToastView toast={toast} onDismiss={dismissToast} />
    </>
  );
}
