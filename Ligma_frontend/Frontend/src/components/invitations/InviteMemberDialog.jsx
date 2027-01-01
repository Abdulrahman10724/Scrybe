import { useEffect, useRef, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Check, Copy } from "lucide-react";
import { useForm } from "react-hook-form";
import { useDispatch, useSelector } from "react-redux";
import { toast } from "sonner";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { FormError, FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { ASSIGNABLE_ROLES, ROLE_HELP } from "@/lib/workspace/members";
import { clearInvitationCreateResult, createWorkspaceInvitation } from "@/redux/invitationSlice";

const schema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
  role: z.enum(ASSIGNABLE_ROLES),
});

function InviteForm({ workspaceId, onClose, onCreated }) {
  const dispatch = useDispatch();
  const [failure, setFailure] = useState(null);
  const { register, handleSubmit, formState } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { email: "", role: "Contributor" },
  });
  const { errors, isSubmitting } = formState;

  const submit = handleSubmit(async (values) => {
    setFailure(null);
    const result = await dispatch(createWorkspaceInvitation({ workspaceId, payload: values }));
    if (!createWorkspaceInvitation.fulfilled.match(result)) {
      setFailure(result.payload || "The invitation was not created. Try again.");
      return;
    }
    toast.success("Invitation email sent");
    onCreated?.();
  });

  return (
    <form onSubmit={submit} noValidate className="grid gap-4">
      {failure && <FormError>{failure}</FormError>}
      <FormField label="Email" error={errors.email}>
        {(field) => (
          <Input {...field} {...register("email")} type="email" autoFocus autoComplete="off" placeholder="name@company.com" className="h-11 text-[16px]" />
        )}
      </FormField>
      <fieldset className="grid gap-1.5">
        <legend className="mb-1.5 text-[15px] font-medium">Role</legend>
        {ASSIGNABLE_ROLES.map((role) => (
          <label key={role} className="role-option">
            <input type="radio" value={role} {...register("role")} />
            <span>
              <span className="block text-[15px] font-medium">{role}</span>
              <span className="block text-[14px] text-[color:var(--foreground-muted)]">{ROLE_HELP[role]}</span>
            </span>
          </label>
        ))}
      </fieldset>
      <DialogFooter>
        <Button type="button" variant="outline" size="lg" onClick={onClose}>Cancel</Button>
        <Button type="submit" size="lg" disabled={isSubmitting}>{isSubmitting ? "Sending" : "Send invitation"}</Button>
      </DialogFooter>
    </form>
  );
}

function InviteLink({ link, onAnother, onClose }) {
  const linkRef = useRef(null);
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
    } catch {
      linkRef.current?.select();
      toast.error("Copying is blocked here. The link is selected, press Ctrl+C.");
    }
  };

  return (
    <div className="grid gap-4">
      <FormField label="Invitation link">
        {(field) => (
          <div className="flex gap-2">
            <Input {...field} ref={linkRef} readOnly value={link} onFocus={(event) => event.target.select()} className="h-11 text-[15px]" />
            <Button type="button" size="lg" onClick={copy} className="w-28">
              {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
              <span aria-live="polite">{copied ? "Copied" : "Copy"}</span>
            </Button>
          </div>
        )}
      </FormField>
      <DialogFooter>
        <Button type="button" variant="outline" size="lg" onClick={onAnother}>Invite another</Button>
        <Button type="button" size="lg" onClick={onClose}>Done</Button>
      </DialogFooter>
    </div>
  );
}

export default function InviteMemberDialog({ workspaceId, open, onOpenChange, onCreated }) {
  const dispatch = useDispatch();
  const inviteLink = useSelector((state) => state.invitations.createResult?.inviteLink);

  useEffect(() => {
    if (!open) dispatch(clearInvitationCreateResult());
  }, [dispatch, open]);

  const close = () => onOpenChange(false);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{inviteLink ? "The invitation is on its way" : "Invite member"}</DialogTitle>
          <DialogDescription>
            {inviteLink ? "You can also send this link yourself. It works once, for that person." : "They get an email with a link to join this workspace."}
          </DialogDescription>
        </DialogHeader>
        {inviteLink ? (
          <InviteLink link={inviteLink} onAnother={() => dispatch(clearInvitationCreateResult())} onClose={close} />
        ) : (
          <InviteForm workspaceId={workspaceId} onClose={close} onCreated={onCreated} />
        )}
      </DialogContent>
    </Dialog>
  );
}
