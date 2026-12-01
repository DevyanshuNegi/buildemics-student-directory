"use client";

import { useState } from "react";

export function ResearcherToggle({ id, initial }: { id: string; initial: boolean }) {
  const [on, setOn] = useState(initial);
  const [busy, setBusy] = useState(false);

  async function flip() {
    setBusy(true);
    const next = !on;
    const res = await fetch(`/api/admin/profiles/${id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ isResearcher: next }),
    });
    if (res.ok) setOn(next);
    setBusy(false);
  }

  return (
    <button onClick={flip} disabled={busy} className={on ? "btn-primary !py-1.5" : "btn-ghost !py-1.5"} aria-pressed={on}>
      {on ? "★ Researcher" : "Mark as Researcher"}
    </button>
  );
}
