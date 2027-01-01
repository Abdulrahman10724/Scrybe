import { useState } from "react";
import { useDispatch } from "react-redux";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { hideWorkspace } from "@/redux/workspaceSlice";

export default function HideWorkspaceDialog({ workspace, open, onOpenChange, onSuccess }) {
  const dispatch = useDispatch();
  const [saving, setSaving] = useState(false);

  const hide = async () => {
    setSaving(true);
    const result = await dispatch(hideWorkspace(workspace.id));
    setSaving(false);
    if (!hideWorkspace.fulfilled.match(result)) {
      toast.error(result.payload || "The workspace was not hidden. Try again.");
      return;
    }
    toast.success(`${workspace.title} is hidden`);
    onOpenChange(false);
    onSuccess?.();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent showCloseButton={false}>
        <DialogHeader>
          <DialogTitle>Hide {workspace?.title}?</DialogTitle>
          <DialogDescription>
            It leaves your list, and only yours. Nothing is deleted, and you can bring it back from Hidden at any time.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" size="lg" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button size="lg" onClick={hide} disabled={saving}>{saving ? "Hiding" : "Hide workspace"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
