import { useState } from "react";
import { useDispatch } from "react-redux";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { FormError, FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { deleteWorkspace } from "@/redux/workspaceSlice";

function ConfirmForm({ workspace, onClose, onSuccess }) {
  const dispatch = useDispatch();
  const [typed, setTyped] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [failure, setFailure] = useState(null);
  const matches = typed.trim() === workspace.title;

  const submit = async (event) => {
    event.preventDefault();
    if (!matches || deleting) return;
    setDeleting(true);
    setFailure(null);
    const result = await dispatch(deleteWorkspace({ workspaceId: workspace.id, confirmTitle: typed.trim() }));
    setDeleting(false);
    if (!deleteWorkspace.fulfilled.match(result)) {
      setFailure(result.payload || "The workspace was not deleted. Try again.");
      return;
    }
    toast.success(`${workspace.title} is deleted`);
    onClose();
    onSuccess?.();
  };

  return (
    <form onSubmit={submit} className="grid gap-4">
      {failure && <FormError>{failure}</FormError>}
      <FormField label={<>Type <strong>{workspace.title}</strong> to confirm</>}>
        {(field) => (
          <Input {...field} value={typed} onChange={(event) => setTyped(event.target.value)} autoFocus autoComplete="off" className="h-11 text-[16px]" />
        )}
      </FormField>
      <DialogFooter>
        <Button type="button" variant="outline" size="lg" onClick={onClose}>Keep it</Button>
        <Button type="submit" variant="destructive" size="lg" disabled={!matches || deleting}>
          {deleting ? "Deleting" : "Delete this workspace"}
        </Button>
      </DialogFooter>
    </form>
  );
}

export default function DeleteWorkspaceDialog({ workspace, open, onOpenChange, onSuccess }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Delete {workspace?.title}?</DialogTitle>
          <DialogDescription>
            Its notes, tasks, chat and history are deleted for everyone. You can&apos;t undo this.
          </DialogDescription>
        </DialogHeader>
        {workspace && <ConfirmForm workspace={workspace} onClose={() => onOpenChange(false)} onSuccess={onSuccess} />}
      </DialogContent>
    </Dialog>
  );
}
