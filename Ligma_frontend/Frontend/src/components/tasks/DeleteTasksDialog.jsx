import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";

const plural = (count, word) => `${count} ${word}${count === 1 ? "" : "s"}`;

export function DeleteTasksDialog({ open, count, subtaskCount, onCancel, onConfirm }) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onCancel()}>
      <DialogContent showCloseButton={false}>
        <DialogHeader>
          <DialogTitle>Delete {count === 1 ? "this item" : plural(count, "task")}?</DialogTitle>
          <DialogDescription>
            {subtaskCount > 0 && `${plural(subtaskCount, "subtask")} will be deleted too. `}
            You can&apos;t undo this.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" size="lg" onClick={onCancel}>Keep</Button>
          <Button variant="destructive" size="lg" onClick={onConfirm}>Delete</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
