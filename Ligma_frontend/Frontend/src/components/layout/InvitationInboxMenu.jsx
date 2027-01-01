import { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import { Bell, Check, X } from "lucide-react";

import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from "../ui/dropdown-menu";
import { acceptMyInvitationById, fetchMyPendingInvitations, rejectMyInvitationById } from "../../redux/invitationSlice";
import { fetchWorkspaces } from "../../redux/workspaceSlice";
import { useSocket } from "../../hooks/useSocket";

export default function InvitationInboxMenu() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const inbox = useSelector((state) => state.invitations.inbox || []);
  const inboxLoading = useSelector((state) => state.invitations.inboxLoading);

  const { on, off } = useSocket();

  // Fetch once on mount (covers "user logs in")
  useEffect(() => {
    dispatch(fetchMyPendingInvitations());
  }, [dispatch]);

  // Fetch only when a real-time invitation event arrives via Socket.IO
  useEffect(() => {
    const handleInvitationEvent = () => {
      dispatch(fetchMyPendingInvitations({ force: true }));
    };

    on("invitation:updated", handleInvitationEvent);

    return () => {
      off("invitation:updated", handleInvitationEvent);
    };
  }, [dispatch, on, off]);

  const handleAccept = async (invitation) => {
    const result = await dispatch(acceptMyInvitationById(invitation.id));
    if (acceptMyInvitationById.fulfilled.match(result)) {
      await dispatch(fetchWorkspaces());
      const workspaceId = result.payload?.data?.workspace?.id || invitation.workspaceId;
      if (workspaceId) {
        navigate(`/workspace/${workspaceId}/canvas`, { replace: true });
      }
    }
  };

  const handleReject = async (invitation) => {
    await dispatch(rejectMyInvitationById(invitation.id));
  };

  return (
    <DropdownMenu onOpenChange={(open) => { if (open) dispatch(fetchMyPendingInvitations({ force: true })); }}>
      <DropdownMenuTrigger aria-label={inbox.length ? `Invitations, ${inbox.length} waiting` : "Invitations"} className="relative inline-flex cursor-pointer items-center justify-center rounded-full border border-[color:var(--border)] bg-[color:var(--bg-surface)] p-2.5 shadow-sm transition-colors hover:border-[color:var(--accent)] focus:outline-none">
        <Bell className="h-4 w-4 text-[color:var(--text-primary)]" />
        {inbox.length > 0 ? (
          <span className="absolute -right-1 -top-1 inline-flex min-w-5 items-center justify-center rounded-full bg-[color:var(--danger)] px-1.5 py-0.5 text-[10px] font-semibold text-white">
            {inbox.length}
          </span>
        ) : null}
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" sideOffset={10} className="w-96 max-w-[calc(100vw-1.5rem)] p-4">
        <div className="mb-3 flex items-baseline justify-between gap-4">
          <p className="text-[17px] font-semibold">Invitation inbox</p>
          <span className="text-[14px] text-[color:var(--foreground-muted)]">{inbox.length} pending</span>
        </div>

        {inbox.length === 0 ? (
          <p className="text-[15px] text-[color:var(--foreground-muted)]">
            {inboxLoading ? "Loading invitations" : "No invitations. When someone invites you to a workspace, it lands here."}
          </p>
        ) : (
          <div className="grid gap-3">
            {inbox.map((invitation) => (
              <div key={invitation.id} className="envelope !min-h-0">
                <div className="flex items-start justify-between gap-4">
                  <p className="min-w-0 pt-1 font-[family-name:var(--font-hand)] text-[18px] leading-snug [overflow-wrap:anywhere]">{invitation.workspaceTitle}</p>
                  <span className="postage">{invitation.role}</span>
                </div>
                <p className="mt-1 text-[14px] [overflow-wrap:anywhere]">{invitation.email}</p>
                <div className="mt-3 flex gap-2">
                  <button type="button" onClick={() => handleAccept(invitation)} className="note-button inline-flex items-center gap-1.5">
                    <Check aria-hidden="true" className="h-4 w-4" /> Accept
                  </button>
                  <button type="button" onClick={() => handleReject(invitation)} className="note-button is-quiet inline-flex items-center gap-1.5">
                    <X aria-hidden="true" className="h-4 w-4" /> Reject
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}