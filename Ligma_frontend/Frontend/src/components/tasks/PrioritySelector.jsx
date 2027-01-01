import { Flag } from "lucide-react";

import { TASK_PRIORITIES } from "@/lib/tasks/config";
import { FieldMenu } from "./FieldMenu";

const OPTIONS = [null, ...TASK_PRIORITIES].map((value) => ({
  value,
  label: value || "No priority",
  icon: <PriorityFlag priority={value} />,
}));

export function PriorityFlag({ priority }) {
  const filled = priority === "Urgent" || priority === "High";
  return (
    <Flag
      aria-hidden="true"
      className="h-4 w-4 shrink-0"
      fill={filled ? "currentColor" : "none"}
      data-priority={priority || undefined}
    />
  );
}

export function PrioritySelector({ value, onChange, disabled, compact }) {
  return <FieldMenu label="Priority" value={value} options={OPTIONS} onChange={onChange} disabled={disabled} compact={compact} />;
}
