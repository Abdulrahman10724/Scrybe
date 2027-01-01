import { CheckSquare, CircleHelp, GitBranch, Info, Link2 } from "lucide-react";

// The five kinds of item the classifier (or a person) can give a note.
export const TASK_TYPES = [
  { value: "Action", label: "Action", plural: "Actions", Icon: CheckSquare },
  { value: "Decision", label: "Decision", plural: "Decisions", Icon: GitBranch },
  { value: "Question", label: "Question", plural: "Questions", Icon: CircleHelp },
  { value: "Information", label: "Information", plural: "Information", Icon: Info },
  { value: "Reference", label: "Reference", plural: "References", Icon: Link2 },
];

// `next` is the one-click step shown on a card.
export const TASK_STATUSES = [
  { value: "To Do", label: "To do", next: { status: "In Progress", label: "Start" } },
  { value: "In Progress", label: "In progress", next: { status: "Completed", label: "Finish" } },
  { value: "Completed", label: "Done", next: { status: "To Do", label: "Reopen" } },
];

export const TASK_PRIORITIES = ["Urgent", "High", "Medium", "Low"];

export const TITLE_MAX_LENGTH = 500;
export const DESCRIPTION_MAX_LENGTH = 5000;
