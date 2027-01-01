import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { useDispatch } from "react-redux";
import { useNavigate } from "react-router-dom";

import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { FormError, FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { workspaceSchema } from "@/lib/workspace/schema";
import { createWorkspace } from "@/redux/workspaceSlice";

function WorkspaceForm({ onClose }) {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [failure, setFailure] = useState(null);
  const { register, handleSubmit, formState } = useForm({
    resolver: zodResolver(workspaceSchema),
    defaultValues: { title: "", description: "" },
  });
  const { errors, isSubmitting } = formState;

  const submit = handleSubmit(async (values) => {
    setFailure(null);
    const result = await dispatch(createWorkspace(values));
    if (!createWorkspace.fulfilled.match(result)) {
      setFailure(result.payload || "The workspace was not created. Try again.");
      return;
    }
    onClose();
    const id = result.payload?.data?.workspace?.id;
    if (id) navigate(`/workspace/${id}/canvas`);
  });

  return (
    <form onSubmit={submit} noValidate className="grid gap-4">
      {failure && <FormError>{failure}</FormError>}
      <FormField label="Name" error={errors.title}>
        {(field) => <Input {...field} {...register("title")} autoFocus autoComplete="off" placeholder="Spring launch" className="h-11 text-[16px]" />}
      </FormField>
      <FormField label="What is it for? (optional)" error={errors.description}>
        {(field) => <Textarea {...field} {...register("description")} className="min-h-24 text-[16px]" />}
      </FormField>
      <DialogFooter>
        <Button type="button" variant="outline" size="lg" onClick={onClose}>Cancel</Button>
        <Button type="submit" size="lg" disabled={isSubmitting}>{isSubmitting ? "Creating" : "Create workspace"}</Button>
      </DialogFooter>
    </form>
  );
}

export default function CreateWorkspaceDialog({ open, onOpenChange }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>New workspace</DialogTitle>
          <DialogDescription>You can invite people once it is made.</DialogDescription>
        </DialogHeader>
        <WorkspaceForm onClose={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}
