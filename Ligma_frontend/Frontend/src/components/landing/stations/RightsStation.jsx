import { useState } from "react";
import { Lock, LockOpen } from "lucide-react";

import { canEditAs, NOTE_SIZE } from "@/lib/landing/desk";
import { DeskPaper } from "../DeskPaper";

const ROLES = ["Lead", "Contributor", "Viewer"];

function explain(role, isLocked) {
  if (role === "Lead") return isLocked ? "Locked for the others. You can still change it." : "You can change it, and lock it.";
  if (role === "Viewer") return "You can read it, but not change it.";
  return isLocked ? "This is locked, so you can't change it." : "You can change it.";
}

export function RightsStation({ mine, text, writeMine, isLocked, act }) {
  const [role, setRole] = useState("Lead");
  const [refusals, setRefusals] = useState(0);
  const canEdit = canEditAs(role, isLocked);
  const pickRole = (next) => {
    setRole(next);
    setRefusals(0);
  };

  return (
    <>
      <div className="rights-note">
        <div className="note-place" data-note-slot="" data-tilt="-2" style={{ width: NOTE_SIZE.width * 1.35, height: NOTE_SIZE.height * 1.35 }}>
          <div key={refusals} className={refusals ? "is-refused" : undefined}>
            <DeskPaper
              item={{ ...mine, width: NOTE_SIZE.width * 1.35, height: NOTE_SIZE.height * 1.35, text, tilt: -2 }}
              label="Your note, as this role"
              onWrite={canEdit ? writeMine : undefined}
              onBlocked={canEdit ? undefined : () => setRefusals((count) => count + 1)}
              className={`companion ${canEdit ? "" : "is-closed"}`}
            />
          </div>
          {isLocked && <span className="padlock"><Lock size={22} strokeWidth={2.2} aria-hidden="true" /></span>}
        </div>
        <p className="verdict" role="status"><span key={`${role}${isLocked}`} className="masking-tape">{explain(role, isLocked)}</span></p>
      </div>

      <div className="station-copy">
        <h2>Lock one note, not the whole desk</h2>
        <p className="lead">Everybody gets a role. And a lead can lock a single note, or pick who may change it. Be each of them and try to write.</p>
        <div className="mt-7 flex flex-wrap items-center gap-3">
          <div className="tool-tray type-tabs max-w-full" role="tablist" aria-label="Look at the note as">
            {ROLES.map((name) => (
              <button key={name} type="button" role="tab" aria-selected={role === name} onClick={() => pickRole(name)}>{name}</button>
            ))}
          </div>
          <button type="button" className="mat-button inline-flex items-center gap-2" disabled={role !== "Lead"} onClick={() => act({ type: "lock", isLocked: !isLocked })}>
            {isLocked ? <LockOpen size={17} aria-hidden="true" /> : <Lock size={17} aria-hidden="true" />}
            {isLocked ? "Unlock the note" : "Lock the note"}
          </button>
        </div>
        {role !== "Lead" && <p className="small-print">Only a lead can lock and unlock.</p>}
      </div>
    </>
  );
}
