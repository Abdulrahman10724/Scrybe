import {
  CheckSquare, ClipboardPen, Lock, Maximize2, Move, Pencil, Plus, Shield, Trash2, Unlock,
} from "lucide-react";

import { getEventKind } from "@/lib/history/tape";

const ICONS = {
  NODE_CREATED: Plus,
  NODE_UPDATED: Pencil,
  NODE_MOVED: Move,
  NODE_RESIZED: Maximize2,
  NODE_DELETED: Trash2,
  NODE_LOCKED: Lock,
  NODE_UNLOCKED: Unlock,
  NODE_PERMISSION_CHANGED: Shield,
  TASK_CREATED: CheckSquare,
  TASK_UPDATED: ClipboardPen,
  TASK_DELETED: Trash2,
};

export function EventIcon({ eventType }) {
  const Icon = ICONS[eventType] || Pencil;
  return <Icon aria-hidden="true" className={`event-icon is-${getEventKind(eventType)}`} />;
}
