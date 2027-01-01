import { useEffect } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";
import { useDispatch } from "react-redux";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { DeskMat } from "@/components/workspace/DeskMat";
import { workspaceSchema } from "@/lib/workspace/schema";
import { fetchWorkspaceById, updateWorkspace } from "@/redux/workspaceSlice";
import { SettingsSection } from "./SettingsSection";

const isSaved = (workspace, { title, description = "" }) =>
  workspace?.title === title && (workspace?.description || "") === description;

export function WorkspaceDetails({ workspace, canEdit }) {
  const dispatch = useDispatch();
  const { id, title = "", description = "" } = workspace;
  const { register, handleSubmit, reset, control, formState } = useForm({
    resolver: zodResolver(workspaceSchema),
    defaultValues: { title, description },
  });
  const { errors, isSubmitting, isDirty } = formState;
  const draft = useWatch({ control });

  // Only a new name or description replaces what is in the form, not every
  // reload of the workspace: that would wipe what someone is typing.
  useEffect(() => {
    reset({ title, description });
  }, [title, description, reset]);

  const save = handleSubmit(async (values) => {
    const result = await dispatch(updateWorkspace({ workspaceId: id, payload: values }));
    let saved = updateWorkspace.fulfilled.match(result);
    if (!saved) {
      // The answer can get lost after the server has saved. Look before complaining.
      const refresh = await dispatch(fetchWorkspaceById({ workspaceId: id, force: true }));
      saved = fetchWorkspaceById.fulfilled.match(refresh) && isSaved(refresh.payload?.data?.workspace, values);
    }
    if (!saved) {
      toast.error(result.payload || "Your changes were not saved. Try again.");
      return;
    }
    reset(values);
    toast.success("Changes saved");
  });

  return (
    <SettingsSection
      title="Workspace information"
      description={canEdit ? "Everyone in this workspace sees these." : "Only the owner can change these."}
    >
      <div className="mt-5 grid gap-x-8 gap-y-7 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.85fr)]">
        <form onSubmit={save} noValidate className="grid content-start gap-4">
          <FormField label="Name" error={errors.title}>
            {(field) => <Input {...field} {...register("title")} readOnly={!canEdit} autoComplete="off" className="h-11 text-[16px] read-only:bg-[color:var(--surface-muted)]" />}
          </FormField>
          <FormField label="Description" error={errors.description}>
            {(field) => <Textarea {...field} {...register("description")} readOnly={!canEdit} rows={5} className="text-[16px] read-only:bg-[color:var(--surface-muted)]" />}
          </FormField>
          {canEdit && (
            <div className="flex flex-wrap items-center gap-2">
              <Button type="submit" size="lg" disabled={!isDirty || isSubmitting}>{isSubmitting ? "Saving" : "Save changes"}</Button>
              {isDirty && !isSubmitting && (
                <Button type="button" size="lg" variant="ghost" onClick={() => reset({ title, description })}>Discard</Button>
              )}
            </div>
          )}
        </form>
        <figure aria-hidden="true">
          <DeskMat id={id} title={draft.title?.trim() || "No name"} description={draft.description?.trim()} className="min-h-[236px]" />
          <figcaption className="mt-3 text-[14px] text-[color:var(--foreground-muted)]">How it looks in My workspaces</figcaption>
        </figure>
      </div>
    </SettingsSection>
  );
}
