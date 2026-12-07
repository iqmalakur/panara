"use client";

import { useSearchParams } from "next/navigation";
import { useState, type KeyboardEvent } from "react";
import { DisplaySettings } from "./DisplaySettings";
import { ScoringSettings } from "./ScoringSettings";
import { TargetSettings } from "./TargetSettings";

const tabs = [
  { id: "scoring", label: "Scoring", Panel: ScoringSettings },
  { id: "tampilan", label: "Tampilan", Panel: DisplaySettings },
  { id: "target", label: "Target", Panel: TargetSettings },
] as const;

type TabId = (typeof tabs)[number]["id"];

function focusTab(event: KeyboardEvent<HTMLButtonElement>, index: number) {
  let next;
  switch (event.key) {
    case "ArrowLeft": next = (index + tabs.length - 1) % tabs.length; break;
    case "ArrowRight": next = (index + 1) % tabs.length; break;
    case "Home": next = 0; break;
    case "End": next = tabs.length - 1; break;
    default: return;
  }

  event.preventDefault();
  document.getElementById(`settings-tab-${tabs[next].id}`)?.focus();
}

export function SettingsTabs() {
  const requested = useSearchParams().get("tab");
  const selected = tabs.find(({ id }) => id === requested)?.id ?? "scoring";
  const [focused, setFocused] = useState<TabId>();

  function selectTab(id: TabId) {
    if (id === selected) return;

    const url = new URL(window.location.href);
    url.searchParams.set("tab", id);
    window.history.pushState(null, "", url);
  }

  return (
    <>
      <div
        className="settings-tabs"
        role="tablist"
        aria-label="Kelompok pengaturan"
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) setFocused(undefined);
        }}
      >
        {tabs.map(({ id, label }, index) => (
          <button
            key={id}
            id={`settings-tab-${id}`}
            type="button"
            role="tab"
            aria-selected={selected === id}
            aria-controls={`settings-panel-${id}`}
            tabIndex={(focused ?? selected) === id ? 0 : -1}
            onFocus={() => setFocused(id)}
            onKeyDown={(event) => focusTab(event, index)}
            onClick={() => selectTab(id)}
          >
            {label}
          </button>
        ))}
      </div>

      {tabs.map(({ id, Panel }) => (
        <div
          key={id}
          id={`settings-panel-${id}`}
          role="tabpanel"
          aria-labelledby={`settings-tab-${id}`}
          hidden={selected !== id}
          tabIndex={0}
        >
          <Panel />
        </div>
      ))}
    </>
  );
}
