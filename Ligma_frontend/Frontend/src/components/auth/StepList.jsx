import { Check, X } from "lucide-react";

const STATE_NAMES = { done: "Done", active: "Now", failed: "Failed", pending: "Next" };

// Steps of the email check. state: done | active | failed | pending
export function StepList({ steps }) {
  return (
    <ol className="step-list">
      {steps.map(({ title, text, state }) => (
        <li key={title} data-state={state}>
          <span className="step-box" aria-hidden="true">
            {state === "done" && <Check size={16} strokeWidth={3} />}
            {state === "failed" && <X size={16} strokeWidth={3} />}
          </span>
          <span className="sr-only">{STATE_NAMES[state]}: </span>
          <span><b>{title}</b><span>{text}</span></span>
        </li>
      ))}
    </ol>
  );
}
