import { useId, useState, type KeyboardEvent } from "react";
import { PracticeNote } from "@/components/PracticeDetails";
import type { PracticeHistory } from "@/lib/db";
import { getPracticeNote, type NoteSections } from "@/lib/notes";
import { HistoryCoachDecision } from "./HistoryCoachDecision";
import { HistoryThreshold } from "./HistoryThreshold";

const tabs = [
  { id: "notes", label: "Catatan" },
  { id: "result", label: "Kelola hasil" },
] as const;

type Tab = (typeof tabs)[number]["id"];

function HistoryResultManagement({ practice }: { practice: PracticeHistory }) {
  const [editing, setEditing] = useState<"threshold" | "coach">();

  return (
    <div className="grid gap-3">
      <HistoryThreshold
        practice={practice} disabled={editing === "coach"}
        onEditingChange={(open) => setEditing(open ? "threshold" : undefined)}
      />
      <HistoryCoachDecision
        practice={practice} disabled={editing === "threshold"}
        onEditingChange={(open) => setEditing(open ? "coach" : undefined)}
      />
    </div>
  );
}

export function HistorySessionTabs({ practice, onSaveNote }: {
  practice: PracticeHistory;
  onSaveNote: (edits: NoteSections) => Promise<void>;
}) {
  const id = useId();
  const [selected, setSelected] = useState<Tab>("notes");
  const notes = <PracticeNote note={getPracticeNote(practice)} onSave={onSaveNote} />;
  if (practice.mode === "practice") return notes;

  function moveFocus(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let next;
    switch (event.key) {
      case "ArrowLeft": next = (index + tabs.length - 1) % tabs.length; break;
      case "ArrowRight": next = (index + 1) % tabs.length; break;
      case "Home": next = 0; break;
      case "End": next = tabs.length - 1; break;
      default: return;
    }

    event.preventDefault();
    const tab = tabs[next].id;
    setSelected(tab);
    document.getElementById(`${id}-tab-${tab}`)?.focus();
  }

  return (
    <div>
      <div className="settings-tabs" role="tablist" aria-label="Detail sesi">
        {tabs.map(({ id: tab, label }, index) => (
          <button
            key={tab}
            id={`${id}-tab-${tab}`}
            type="button" role="tab" aria-selected={selected === tab}
            aria-controls={`${id}-panel-${tab}`} tabIndex={selected === tab ? 0 : -1}
            className="min-h-11 cursor-pointer px-3 text-sm font-semibold focus-visible:outline-2
              focus-visible:-outline-offset-2 focus-visible:outline-primary"
            onKeyDown={(event) => moveFocus(event, index)} onClick={() => setSelected(tab)}
          >
            {label}
          </button>
        ))}
      </div>
      {tabs.map(({ id: tab }) => (
        <div
          key={tab}
          id={`${id}-panel-${tab}`} role="tabpanel" aria-labelledby={`${id}-tab-${tab}`}
          hidden={selected !== tab}
        >
          {tab === "notes" ? notes : <HistoryResultManagement practice={practice} />}
        </div>
      ))}
    </div>
  );
}
