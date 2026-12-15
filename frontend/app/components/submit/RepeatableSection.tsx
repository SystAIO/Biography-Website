"use client";

import type { ReactNode } from "react";
import { Plus, Trash2 } from "lucide-react";

type Props<T> = {
  heading: string;
  singular: string;
  addLabel: string;
  items: T[];
  onChange: (items: T[]) => void;
  createItem: () => T;
  renderItem: (args: {
    item: T;
    index: number;
    update: (patch: Partial<T>) => void;
    remove: () => void;
  }) => ReactNode;
};

/** Generic add/remove wrapper used for every repeatable block in the form. */
export default function RepeatableSection<T>({
  heading, singular, addLabel, items, onChange, createItem, renderItem,
}: Props<T>) {
  function add() {
    onChange([...items, createItem()]);
  }

  return (
    <div className="mt-8">
      <div className="flex items-center justify-between gap-3">
        <h3 className="font-serif text-[19px]">{heading}</h3>
        {items.length > 0 && (
          <span className="text-[12px] text-muted">{items.length} {items.length === 1 ? singular : `${singular}s`}</span>
        )}
      </div>

      {items.length > 0 && (
        <div className="mt-4 space-y-4">
          {items.map((item, index) => {
            const update = (patch: Partial<T>) => {
              const next = items.slice();
              next[index] = { ...next[index], ...patch };
              onChange(next);
            };
            const remove = () => onChange(items.filter((_, i) => i !== index));
            const key = (item as { id?: string }).id || `new-${index}`;
            return (
              <div key={key} className="rounded-xl border border-line bg-paper/60 p-4 sm:p-5">
                <div className="mb-4 flex items-center justify-between gap-3">
                  <span className="text-[11px] font-semibold uppercase tracking-[1.2px] text-muted">
                    {singular} {index + 1}
                  </span>
                  <button
                    type="button"
                    aria-label={`Remove ${singular} ${index + 1}`}
                    onClick={remove}
                    className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-[12px] font-medium text-muted hover:text-[#A3301A]"
                  >
                    <Trash2 size={14} aria-hidden="true" />
                    Remove
                  </button>
                </div>
                {renderItem({ item, index, update, remove })}
              </div>
            );
          })}
        </div>
      )}

      <button
        type="button"
        aria-label={`Add ${singular}`}
        onClick={add}
        className="mt-4 inline-flex items-center gap-2 text-[13px] font-semibold text-ember hover:text-ember-hover"
      >
        <Plus size={16} aria-hidden="true" />
        {addLabel}
      </button>
    </div>
  );
}
