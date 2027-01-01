import { TASK_TYPES } from "@/lib/tasks/config";
import { FieldMenu } from "./FieldMenu";

const OPTIONS = TASK_TYPES.map(({ value, label, Icon }) => ({
  value,
  label,
  icon: <Icon aria-hidden="true" className="h-4 w-4 shrink-0" />,
}));

// Corrects what the classifier decided; the item moves to the matching tab.
export function TypeSelector({ value, onChange, disabled }) {
  return <FieldMenu label="Type" value={value || "Action"} options={OPTIONS} onChange={onChange} disabled={disabled} />;
}
