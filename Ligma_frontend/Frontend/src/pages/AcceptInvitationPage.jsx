import { useEffect } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { Check, LogIn, UserPlus, X } from "lucide-react";

import { AddressedEnvelope } from "@/components/auth/AddressedEnvelope";
import { AuthDesk } from "@/components/auth/AuthDesk";
import { FormError } from "@/components/ui/form-field";
import {
  acceptInvitationByToken,
  clearCurrentInvitation,
  fetchInvitationByToken,
  rejectInvitationByToken,
} from "@/redux/invitationSlice";
import { fetchWorkspaces } from "@/redux/workspaceSlice";

const STATUS_MESSAGES = {
  Accepted: "You've already accepted this invitation.",
  Rejected: "You've already declined this invitation.",
  Expired: "This invitation has expired.",
  Revoked: "This invitation has been revoked.",
};
const STAMPS = {
  Accepted: { stamp: "Accepted", tone: "good" },
  Rejected: { stamp: "Declined", tone: "bad" },
  Expired: { stamp: "Expired", tone: "bad" },
  Revoked: { stamp: "Revoked", tone: "bad" },
};

// What this person can do with the invitation: answer it, read why not, or sign in first.
function InvitationActions({ invitation, isRecipient, isAuthenticated, onAccept, onDecline }) {
  const location = useLocation();
  if (!isAuthenticated) {
    return (
      <div className="auth-actions">
        <Link to="/login" state={{ from: location }} className="ink-button auth-button"><LogIn size={18} aria-hidden="true" /> Sign in</Link>
        <Link to="/register" state={{ from: location }} className="paper-button"><UserPlus size={18} aria-hidden="true" /> Create account</Link>
      </div>
    );
  }
  if (!isRecipient) {
    return <p className="auth-lead">This invitation is assigned to <b>{invitation.email}</b>. Sign in with that account to continue.</p>;
  }
  if (invitation.status === "Pending") {
    return (
      <div className="auth-actions">
        <button type="button" className="ink-button auth-button" onClick={onAccept}><Check size={18} aria-hidden="true" /> Accept invitation</button>
        <button type="button" className="paper-button" onClick={onDecline}><X size={18} aria-hidden="true" /> Decline</button>
      </div>
    );
  }
  return (
    <>
      <p className="auth-lead"><b>{STATUS_MESSAGES[invitation.status] || "This invitation is no longer active."}</b></p>
      {invitation.status === "Accepted" && (
        <div className="auth-actions"><Link to={`/workspace/${invitation.workspaceId}/settings`} replace className="ink-button auth-button">Go to workspace</Link></div>
      )}
    </>
  );
}

export default function AcceptInvitationPage() {
  const { token } = useParams();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { currentInvitation: invitation, publicLoading, error } = useSelector((state) => state.invitations);
  const { user, isAuthenticated } = useSelector((state) => state.auth);
  const isRecipient = isAuthenticated && user?.email?.toLowerCase() === invitation?.email?.toLowerCase();

  useEffect(() => {
    if (token) dispatch(fetchInvitationByToken(token));
    return () => {
      dispatch(clearCurrentInvitation());
    };
  }, [dispatch, token]);

  const accept = async () => {
    const result = await dispatch(acceptInvitationByToken(token));
    if (!acceptInvitationByToken.fulfilled.match(result)) return;
    dispatch(fetchWorkspaces());
    const workspaceId = result.payload?.data?.workspace?.id;
    if (workspaceId) navigate(`/workspace/${workspaceId}/settings`, { replace: true });
  };
  const decline = async () => {
    const result = await dispatch(rejectInvitationByToken(token));
    if (rejectInvitationByToken.fulfilled.match(result)) navigate("/dashboard", { replace: true });
  };

  return (
    <AuthDesk
      object={<AddressedEnvelope to={invitation?.email || "Somebody on your team"} postage={invitation?.role} {...STAMPS[invitation?.status]} />}
      title={invitation ? `Join ${invitation.workspaceTitle}` : "Workspace invitation"}
      lead={publicLoading ? <span role="status">Loading invitation…</span> : "Review the invitation before joining the workspace."}
    >
      {error && <div className="mt-5"><FormError>{error}</FormError></div>}
      {invitation && (
        <>
          <dl className="auth-facts">
            <dt>Workspace</dt><dd>{invitation.workspaceTitle}</dd>
            <dt>Invitee</dt><dd>{invitation.email}</dd>
            <dt>Role</dt><dd>{invitation.role}</dd>
            <dt>Status</dt><dd>{invitation.status}</dd>
          </dl>
          <InvitationActions invitation={invitation} isRecipient={isRecipient} isAuthenticated={isAuthenticated} onAccept={accept} onDecline={decline} />
        </>
      )}
      {error && !invitation && <div className="auth-actions"><Link to="/" className="paper-button">Go to home page</Link></div>}
    </AuthDesk>
  );
}
