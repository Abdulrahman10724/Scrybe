import { useCallback, useMemo, useRef, useState } from "react";
import {
  DndContext,
  DragOverlay,
  MouseSensor,
  TouchSensor,
  pointerWithin,
  rectIntersection,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import { SortableContext, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { LayoutGroup, MotionConfig, motion } from "motion/react";

import { cn } from "@/lib/utils";
import { TASK_STATUSES } from "@/lib/tasks/config";
import { getReorderChanges, groupByStatus, isFromCardControls } from "@/lib/tasks/board";
import { AddNote } from "./AddNote";
import { Clipboard } from "./Clipboard";
import { TaskCard } from "./TaskCard";

const DONE_SHOWN = 6;
const NO_SUBTASKS = [];
const EMPTY_TEXT = {
  "To Do": "Nothing waiting. Write a job on the canvas, or add one here.",
  "In Progress": "Press Start on a task, or drag it here.",
  Completed: "Finished tasks land here.",
};

const isColumn = (id) => TASK_STATUSES.some(({ value }) => value === id);

// The card under the pointer wins over the clipboard it lies on.
function findDropTarget(args) {
  const hits = pointerWithin(args);
  if (!hits.length) return rectIntersection(args);
  const card = hits.find(({ id }) => !isColumn(id));
  return card ? [card] : hits;
}

// Buttons and menus on a card must not start a drag.
function getDragHandlers(listeners = {}) {
  return Object.fromEntries(
    Object.entries(listeners).map(([name, handler]) => [name, (event) => !isFromCardControls(event) && handler(event)]),
  );
}

function SortableCard({ id, children }) {
  const { listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id });
  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={cn("touch-manipulation", isDragging && "opacity-30")}
      {...getDragHandlers(listeners)}
    >
      {children}
    </div>
  );
}

// Cards with a priority keep their place, so they only move between clipboards.
function DraggableCard({ id, children }) {
  const { listeners, setNodeRef, isDragging } = useDraggable({ id });
  return (
    <div ref={setNodeRef} className={cn("touch-manipulation", isDragging && "opacity-30")} {...getDragHandlers(listeners)}>
      {children}
    </div>
  );
}

function Column({ status, count, children }) {
  const { setNodeRef, isOver } = useDroppable({ id: status.value });
  return (
    <Clipboard title={status.label} count={count} sheetRef={setNodeRef} over={isOver}>
      {children}
    </Clipboard>
  );
}

export function ActionBoard({
  tasks, members, subtasksByParent, canEdit, selecting, selectedIds, onOpen, onSelect, onAdd, onUpdate, onStatusChange,
}) {
  const [activeId, setActiveId] = useState(null);
  const [settling, setSettling] = useState(false); // dnd-kit, not motion, moves a dropped card
  const settleTimer = useRef(null);
  const [showAllDone, setShowAllDone] = useState(false);

  const groups = useMemo(() => groupByStatus(tasks), [tasks]);
  const taskById = useMemo(() => new Map(tasks.map((task) => [task.id, task])), [tasks]);
  const canDrag = canEdit && !selecting;

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 8 } }),
  );

  const finishDrag = useCallback(() => {
    setActiveId(null);
    settleTimer.current = setTimeout(() => setSettling(false), 320);
  }, []);

  const handleDragStart = ({ active }) => {
    clearTimeout(settleTimer.current);
    setSettling(true);
    setActiveId(active.id);
  };

  const handleDragEnd = ({ active, over }) => {
    finishDrag();
    const task = taskById.get(active.id);
    if (!task || !over) return;
    const from = task.status || "To Do";
    const to = isColumn(over.id) ? over.id : taskById.get(over.id)?.status || "To Do";
    if (from !== to) {
      onStatusChange(task.id, to);
      return;
    }
    if (task.priority || isColumn(over.id) || to === "Completed") return;
    const loose = groups[to].filter((item) => !item.priority);
    getReorderChanges(loose, active.id, over.id).forEach(({ id, order }) => onUpdate(id, { order }));
  };

  const renderCard = (task, lifted = false) => (
    <TaskCard
      task={task}
      members={members}
      subtasks={subtasksByParent.get(task.id) || NO_SUBTASKS}
      canEdit={canEdit}
      selecting={selecting}
      selected={selectedIds.has(task.id)}
      lifted={lifted}
      onOpen={onOpen}
      onSelect={onSelect}
      onAdd={onAdd}
      onUpdate={onUpdate}
      onStatusChange={onStatusChange}
    />
  );

  const renderColumn = (status) => {
    const list = groups[status.value];
    const isDone = status.value === "Completed";
    const shown = isDone && !showAllDone ? list.slice(0, DONE_SHOWN) : list;
    const sortableIds = isDone ? [] : list.filter((task) => !task.priority).map((task) => task.id);

    return (
      <Column key={status.value} status={status} count={list.length}>
        {canEdit && !isDone && !selecting && (
          <AddNote
            label="Add a task"
            placeholder="What needs doing?"
            members={members}
            onAdd={(data) => onAdd({ ...data, type: "Action", status: status.value })}
          />
        )}
        <SortableContext items={sortableIds} strategy={verticalListSortingStrategy}>
          <ul className={cn("grid gap-4", canEdit && !isDone && !selecting && "mt-4")}>
            {shown.map((task) => {
              const Wrapper = isDone || task.priority ? DraggableCard : SortableCard;
              return (
                <motion.li
                  key={task.id}
                  layoutId={task.id}
                  layout="position"
                  transition={{ duration: settling ? 0 : 0.28, ease: [0.2, 0.8, 0.2, 1] }}
                  className="min-w-0"
                >
                  {canDrag ? <Wrapper id={task.id}>{renderCard(task)}</Wrapper> : renderCard(task)}
                </motion.li>
              );
            })}
          </ul>
        </SortableContext>
        {list.length === 0 && <p className="px-1 py-5 text-[15px] text-[color:var(--foreground-muted)]">{EMPTY_TEXT[status.value]}</p>}
        {isDone && list.length > DONE_SHOWN && (
          <button type="button" onClick={() => setShowAllDone((all) => !all)} className="add-slot mt-4">
            {showAllDone ? "Show fewer" : `Show ${list.length - DONE_SHOWN} more`}
          </button>
        )}
      </Column>
    );
  };

  const active = activeId && taskById.get(activeId);

  return (
    <MotionConfig reducedMotion="user">
      <DndContext
        sensors={sensors}
        collisionDetection={findDropTarget}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
        onDragCancel={finishDrag}
      >
        <LayoutGroup>
          <div className="grid items-start gap-x-6 gap-y-12 pt-6 md:grid-cols-3">{TASK_STATUSES.map(renderColumn)}</div>
        </LayoutGroup>
        <DragOverlay>{active ? renderCard(active, true) : null}</DragOverlay>
      </DndContext>
    </MotionConfig>
  );
}
