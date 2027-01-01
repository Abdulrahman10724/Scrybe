import { useId } from "react";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";

import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

const schema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Use at least 2 characters")
    .max(40, "Use 40 characters or fewer")
    .regex(/^[\p{L}\p{M}\p{N}\-_ ]+$/u, "Use letters, numbers, spaces, hyphens or underscores"),
  description: z.string().trim().max(140, "Use 140 characters or fewer").optional(),
});

function Field({ label, error, children }) {
  const id = useId();
  return (
    <div className="grid gap-1.5">
      <label htmlFor={id} className="text-[15px] font-medium">{label}</label>
      {children({ id, "aria-invalid": Boolean(error), "aria-describedby": error ? `${id}-error` : undefined })}
      {error && <p id={`${id}-error`} role="alert" className="text-[14px] text-[color:var(--danger)]">{error.message}</p>}
    </div>
  );
}

function ChannelForm({ onSubmit, onCancel }) {
  const { register, handleSubmit, formState } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { name: "", description: "" },
  });
  const { errors, isSubmitting } = formState;

  const submit = handleSubmit(({ name, description }) =>
    onSubmit({ name: name.toLowerCase().replace(/\s+/g, "-"), description: description || "" }),
  );

  return (
    <form onSubmit={submit} noValidate className="grid gap-4">
      <Field label="Name" error={errors.name}>
        {(field) => <Input {...field} {...register("name")} autoFocus autoComplete="off" placeholder="launch-week" className="h-11 text-[16px]" />}
      </Field>
      <Field label="What is it about? (optional)" error={errors.description}>
        {(field) => <Textarea {...field} {...register("description")} className="min-h-20 text-[16px]" />}
      </Field>
      <DialogFooter>
        <Button type="button" variant="outline" size="lg" onClick={onCancel}>Cancel</Button>
        <Button type="submit" size="lg" disabled={isSubmitting}>{isSubmitting ? "Creating" : "Create channel"}</Button>
      </DialogFooter>
    </form>
  );
}

export function CreateChannelDialog({ open, onOpenChange, onSubmit }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>New channel</DialogTitle>
          <DialogDescription>Everyone in this workspace can read it.</DialogDescription>
        </DialogHeader>
        <ChannelForm onSubmit={onSubmit} onCancel={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}
