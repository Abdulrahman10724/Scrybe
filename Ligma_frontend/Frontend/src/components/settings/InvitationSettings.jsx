import { useEffect, useMemo, useState } from "react";
import { UserPlus } from "lucide-react";
import { useDispatch, useSelector } from "react-redux";
import { toast } from "sonner";

import { Envelope } from "@/components/invitations/Envelope";
import { InvitationHistory } from "@/components/invitations/InvitationHistory";
import InviteMemberDialog from "@/components/invitations/InviteMemberDialog";
import { Button } from "@/components/ui/button";
import { FormError } from "@/components/ui/form-field";
import { splitInvitations } from "@/lib/workspace/members";
import { fetchWorkspaceInvitations, revokeInvitationById } from "@/redux/invitationSlice";
import { SettingsSection } from "./SettingsSection";

function PendingInvitations({ workspaceId, invitations, onRevoked }) {
  const dispatch = useDispatch();
  const [revokingId, setRevokingId] = useState(null);

  const revoke = async (invitation) => {
    setRevokingId(invitation.id);
    const result = await dispatch(revokeInvitationById({ workspaceId, invitationId: invitation.id }));
    setRevokingId(null);
    if (revokeInvitationById.fulfilled.match(result)) toast.success(`The invitation for ${invitation.email} no longer works`);
    else toast.error(result.payload || "The invitation was not revoked. Try again.");
    onRevoked();
  };

  return (
    <ul className="mt-5 grid gap-5 sm:grid-cols-2">
      {invitations.map((invitation) => (
        <Envelope key={invitation.id} invitation={invitation}>
          <button type="button" disabled={revokingId === invitation.id} onClick={() => revoke(invitation)} className="note-button">
            {revokingId === invitation.id ? "Revoking" : "Revoke"}
          </button>
        </Envelope>
      ))}
    </ul>
  );
}

export function InvitationSettings({ workspaceId, isOwner }) {
  const dispatch = useDispatch();
  const [inviteOpen, setInviteOpen] = useState(false);
  const { list, loading, listError } = useSelector((state) => state.invitations);
  const { pending, answered } = useMemo(
    () => splitInvitations(list.filter((invitation) => invitation.workspaceId === workspaceId)),
    [list, workspaceId],
  );
  const load = () => dispatch(fetchWorkspaceInvitations(workspaceId));

  useEffect(() => {
    if (isOwner) dispatch(fetchWorkspaceInvitations(workspaceId));
  }, [dispatch, isOwner, workspaceId]);

  const isFirstLoad = loading && !pending.length && !answered.length;

  if (!isOwner) {
    return (
      <SettingsSection title="Invitations" description="Only the workspace owner can see and manage invitations here." />
    );
  }

  return (
    <>
      <SettingsSection
        title="Pending invitations"
        description="Waiting for an answer. Revoke one to stop its link from working."
        action={
          <Button type="button" size="lg" onClick={() => setInviteOpen(true)}>
            <UserPlus aria-hidden="true" />
            Invite member
          </Button>
        }
      >
        {listError && (
          <div className="mt-4 grid justify-items-start gap-3">
            <FormError>{listError}</FormError>
            <button type="button" onClick={load} className="paper-button">Try again</button>
          </div>
        )}
        {pending.length > 0 && <PendingInvitations workspaceId={workspaceId} invitations={pending} onRevoked={load} />}
        {pending.length === 0 && !listError && (
          <p role="status" className="mt-4 text-[15px]">{isFirstLoad ? "Loading invitations" : "No invitations are waiting."}</p>
        )}
      </SettingsSection>

      <SettingsSection title="Invitation history" description="Accepted, rejected, expired and revoked invitations.">
        {answered.length > 0 ? (
          <InvitationHistory invitations={answered} />
        ) : (
          <p className="mt-4 text-[15px]">{isFirstLoad ? "Loading invitations" : "Nothing here yet."}</p>
        )}
      </SettingsSection>

      <InviteMemberDialog workspaceId={workspaceId} open={inviteOpen} onOpenChange={setInviteOpen} onCreated={load} />
    </>
  );
}
