import React, { useEffect } from "react";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import ColorSwatchPicker from "@/components/canvas/ColorSwatchPicker";
import { DEFAULT_ZONE_DRAFT, ZONE_COLOR_PRESETS } from "@/lib/presence-zone.utils";

const zoneSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(60, "Name is too long"),
  description: z.string().trim().max(180, "Description is too long").optional(),
  color: z.string().trim().min(4).max(9),
});

// Name, colour and description of a zone that was just drawn or is edited.
function PresenceZoneEditor({ open, onOpenChange, initialValue, onSubmit, saving }) {
  const isNew = !initialValue?.id;
  const form = useForm({
    resolver: zodResolver(zoneSchema),
    defaultValues: initialValue || DEFAULT_ZONE_DRAFT,
  });
  const { errors } = form.formState;

  useEffect(() => {
    form.reset(initialValue || DEFAULT_ZONE_DRAFT);
  }, [form, initialValue, open]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{isNew ? "Name this zone" : "Edit zone"}</DialogTitle>
          <DialogDescription>
            A zone marks out part of the desk, for a topic or a group of people.
          </DialogDescription>
        </DialogHeader>

        <form id="zone-form" onSubmit={form.handleSubmit(onSubmit)} className="space-y-5 py-1">
          <label className="block space-y-1.5 text-[color:var(--foreground-secondary)]">
            Name
            <Input
              {...form.register("name")}
              autoFocus
              placeholder="Launch week"
              aria-invalid={Boolean(errors.name)}
            />
            {errors.name && <span className="block text-[color:var(--danger)]">{errors.name.message}</span>}
          </label>

          <Controller
            control={form.control}
            name="color"
            render={({ field }) => (
              <ColorSwatchPicker label="Colour" value={field.value} onChange={field.onChange} colors={ZONE_COLOR_PRESETS} />
            )}
          />

          <label className="block space-y-1.5 text-[color:var(--foreground-secondary)]">
            Description (optional)
            <Textarea {...form.register("description")} aria-invalid={Boolean(errors.description)} />
            {errors.description && <span className="block text-[color:var(--danger)]">{errors.description.message}</span>}
          </label>
        </form>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" form="zone-form" disabled={saving}>
            {saving ? "Saving…" : isNew ? "Create zone" : "Save changes"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default React.memo(PresenceZoneEditor);
