import { useEffect, useMemo, useState } from "react";
import { UserPlus } from "lucide-react";
import { useDispatch, useSelector } from "react-redux";
import { useOutletContext, useParams } from "react-router-dom";
import { toast } from "sonner";

import { Envelope } from "@/components/invitations/Envelope";
import InviteMemberDialog from "@/components/invitations/InviteMemberDialog";
import { RemoveMemberDialog } from "@/components/members/RemoveMemberDialog";
import { Roster } from "@/components/members/Roster";
import { RosterLoading } from "@/components/members/RosterLoading";
import { EmptyPage } from "@/components/tasks/EmptyPage";
import {
  changeMemberRole,
  fetchPendingInvitations,
  fetchWorkspaceMembers,
  removeMember,
  setMemberRoleLocally,
} from "@/redux/memberSlice";

export default function MembersPage() {
  const { id: workspaceId } = useParams();
  const dispatch = useDispatch();
  const { presenceUsers = [] } = useOutletContext() || {};
  const { list, pendingInvitations, loading, saving, error } = useSelector((state) => state.members);
  const currentUserId = useSelector((state) => state.auth.user?.id);
  const ownerId = useSelector((state) => state.workspace.activeWorkspace?.ownerId);

  // The store may still hold the people of the workspace opened before this one.
  const members = useMemo(() => list.filter((member) => member.workspaceId === workspaceId), [list, workspaceId]);
  const invitations = pendingInvitations.filter((invitation) => invitation.workspaceId === workspaceId);

  const [inviteOpen, setInviteOpen] = useState(false);
  const [removeOpen, setRemoveOpen] = useState(false);
  const [removing, setRemoving] = useState(null); // the member in the dialog, kept while it closes

  const isOwner = Boolean(currentUserId) && ownerId === currentUserId;
  const isLead = isOwner || members.find((member) => member.userId === currentUserId)?.role === "Lead";
  const hereIds = useMemo(() => new Set(presenceUsers.map((user) => user.userId)), [presenceUsers]);
  const hereCount = members.filter((member) => hereIds.has(member.userId)).length;

  const loadMembers = () => dispatch(fetchWorkspaceMembers({ workspaceId, force: true }));

  // Always fresh on this page. Invitations follow once we know the user is a
  // lead, which the members list tells.
  useEffect(() => {
    if (workspaceId) dispatch(fetchWorkspaceMembers({ workspaceId, force: true }));
  }, [dispatch, workspaceId]);

  useEffect(() => {
    if (workspaceId && isLead) dispatch(fetchPendingInvitations(workspaceId));
  }, [dispatch, workspaceId, isLead]);

  // Shown at once, and put back when the server refuses it.
  const changeRole = async (userId, role) => {
    const previousRole = members.find((member) => member.userId === userId)?.role;
    dispatch(setMemberRoleLocally({ userId, role }));
    const result = await dispatch(changeMemberRole({ workspaceId, userId, role }));
    if (changeMemberRole.fulfilled.match(result)) {
      toast.success("Role updated");
      return;
    }
    if (previousRole) dispatch(setMemberRoleLocally({ userId, role: previousRole }));
    toast.error(result.payload || "The role was not changed. Try again.");
  };

  const askRemove = (member) => {
    setRemoving(member);
    setRemoveOpen(true);
  };

  const confirmRemove = async () => {
    const result = await dispatch(removeMember({ workspaceId, userId: removing.userId }));
    setRemoveOpen(false);
    if (removeMember.fulfilled.match(result)) toast.success("Member removed");
    else toast.error(result.payload || "They were not removed. Try again.");
  };

  return (
    <div className="mat-floor min-h-full">
      <div className="mx-auto max-w-[1160px] px-3 pb-24 pt-6 sm:px-6">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4 text-[color:var(--mat-ink)]">
          <div>
            <h2 className="text-[28px] font-semibold leading-tight">Members</h2>
            <p className="text-[16px]">
              {members.length} {members.length === 1 ? "person" : "people"} in this workspace
              {hereCount > 0 && `, ${hereCount} here now`}
            </p>
          </div>
          {isLead && (
            <button type="button" onClick={() => setInviteOpen(true)} className="desk-open">
              <UserPlus aria-hidden="true" className="h-4 w-4" />
              Invite member
            </button>
          )}
        </div>

        {members.length > 0 ? (
          <Roster
            members={members}
            currentUserId={currentUserId}
            hereIds={hereIds}
            canManage={isLead}
            saving={saving}
            onChangeRole={changeRole}
            onRemove={askRemove}
          />
        ) : loading ? (
          <RosterLoading />
        ) : (
          <div className="paper-sheet pb-8 text-center">
            <EmptyPage title={error ? "The members didn't load" : "No members found"}>{error || "Load the page again to check."}</EmptyPage>
            <button type="button" onClick={loadMembers} className="paper-button -mt-6">Try again</button>
          </div>
        )}

        {isLead && invitations.length > 0 && (
          <section aria-labelledby="pending-invitations" className="mt-10">
            <h3 id="pending-invitations" className="text-[20px] font-semibold text-[color:var(--mat-ink)]">
              Invited, no answer yet ({invitations.length})
            </h3>
            <ul className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {invitations.map((invitation) => <Envelope key={invitation.id} invitation={invitation} />)}
            </ul>
          </section>
        )}
      </div>

      <InviteMemberDialog
        workspaceId={workspaceId}
        open={inviteOpen}
        onOpenChange={setInviteOpen}
        onCreated={() => dispatch(fetchPendingInvitations(workspaceId))}
      />
      <RemoveMemberDialog member={removing} open={removeOpen} saving={saving} onCancel={() => setRemoveOpen(false)} onConfirm={confirmRemove} />
    </div>
  );
}
