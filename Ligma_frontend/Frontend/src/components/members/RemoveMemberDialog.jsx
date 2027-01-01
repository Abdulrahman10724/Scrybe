import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { getMemberName } from "@/lib/person-color";

export function RemoveMemberDialog({ member, open, saving, onCancel, onConfirm }) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onCancel()}>
      <DialogContent showCloseButton={false}>
        <DialogHeader>
          <DialogTitle>Remove {getMemberName(member)}?</DialogTitle>
          <DialogDescription>They lose access to this workspace right away. You can invite them again later.</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" size="lg" onClick={onCancel}>Cancel</Button>
          <Button variant="destructive" size="lg" onClick={onConfirm} disabled={saving}>{saving ? "Removing" : "Remove"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
