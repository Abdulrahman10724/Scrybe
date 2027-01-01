import { useEffect, useState } from "react";
import { Link, Outlet, useParams, useNavigate, NavLink } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { toast } from "sonner";
import {
  LayoutDashboard,
  Milestone,
  MessageSquare,
  Users,
  History,
  Settings,
  ArrowLeft,
} from "lucide-react";
import MobileBottomNav from "../components/layout/MobileBottomNav";
import {
  fetchWorkspaceById,
  clearActiveWorkspace,
  removeWorkspaceLocally,
  setActiveWorkspaceRole,
} from "../redux/workspaceSlice";
import {
  clearMembers,
  setMemberRoleLocally,
  removeMemberLocally,
} from "../redux/memberSlice";
import AccountMenu from "../components/layout/AccountMenu";
import InvitationInboxMenu from "../components/layout/InvitationInboxMenu";
import WorkspaceTabs from "../components/layout/WorkspaceTabs";
import ThemeToggle from "../components/ui/ThemeToggle";
import useSocket from "../hooks/useSocket";
import { getInitials } from "../lib/presence-zone.utils";
import { getPersonColor } from "../lib/person-color";

export default function WorkspacePage() {
  const { id } = useParams();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { activeWorkspace, loading, error } = useSelector((state) => state.workspace);
  const { user: currentUser } = useSelector((state) => state.auth);
  const { status, on, off } = useSocket({ workspaceId: id, autoJoin: true });
  const [presenceUsers, setPresenceUsers] = useState([]);

  /* ── Data + socket effects — unchanged from original ─────────────────── */
  useEffect(() => {
    if (id) {
      dispatch(fetchWorkspaceById(id));
    }
  }, [dispatch, id]);

  // Browser tab title: "<Workspace name> · Scrybe"
  useEffect(() => {
    document.title = activeWorkspace?.title
      ? `${activeWorkspace.title} · Scrybe`
      : "Scrybe";
    return () => {
      document.title = "Scrybe";
    };
  }, [activeWorkspace?.title]);

  useEffect(() => {
    const handlePresence = (payload) => {
      if (payload?.workspaceId !== id) return;
      setPresenceUsers(payload?.users || []);
    };

    on("workspace:presence", handlePresence);
    return () => {
      off("workspace:presence", handlePresence);
    };
  }, [id, on, off]);

  useEffect(() => {
    const handleRoleUpdated = (payload) => {
      if (payload?.workspaceId !== id || !payload?.member) return;
      dispatch(
        setMemberRoleLocally({
          userId: payload.member.userId,
          role: payload.member.role,
        }),
      );
    };

    on("member:role-updated", handleRoleUpdated);
    return () => {
      off("member:role-updated", handleRoleUpdated);
    };
  }, [dispatch, id, on, off]);

  useEffect(() => {
    const handleMemberRemoved = (payload) => {
      if (payload?.workspaceId !== id || !payload?.userId) return;

      if (payload.userId === currentUser?.id) {
        toast.error("You have been removed from this workspace.");
        dispatch(clearActiveWorkspace());
        dispatch(clearMembers());
        navigate("/dashboard", { replace: true });
        return;
      }

      dispatch(removeMemberLocally(payload.userId));
    };

    on("member:removed", handleMemberRemoved);
    return () => {
      off("member:removed", handleMemberRemoved);
    };
  }, [currentUser?.id, dispatch, id, navigate, on, off]);

  // Sent only to the affected user's sessions (per-user socket room).
  useEffect(() => {
    const handleAccessRevoked = (payload) => {
      if (!payload?.workspaceId) return;
      dispatch(removeWorkspaceLocally(payload.workspaceId));
      if (payload.workspaceId !== id) return;

      toast.error("You have been removed from this workspace.");
      dispatch(clearActiveWorkspace());
      dispatch(clearMembers());
      navigate("/dashboard", { replace: true });
    };

    const handleRoleChanged = (payload) => {
      if (!payload?.workspaceId || !payload?.role) return;
      dispatch(setActiveWorkspaceRole(payload));
      if (payload.workspaceId === id) {
        toast.info(`Your role in this workspace is now ${payload.role}.`);
      }
    };

    on("workspace:access-revoked", handleAccessRevoked);
    on("workspace:role-changed", handleRoleChanged);
    return () => {
      off("workspace:access-revoked", handleAccessRevoked);
      off("workspace:role-changed", handleRoleChanged);
    };
  }, [dispatch, id, navigate, on, off]);

  useEffect(() => {
    const handleWorkspaceDeleted = (payload) => {
      if (!payload?.workspaceId) return;
      dispatch(removeWorkspaceLocally(payload.workspaceId));
      // The owner's own delete flow navigates away by itself.
      if (payload.workspaceId !== id || payload.actorId === currentUser?.id) return;

      toast.error("This workspace was deleted by its owner.");
      dispatch(clearMembers());
      navigate("/dashboard", { replace: true });
    };

    on("workspace:deleted", handleWorkspaceDeleted);
    return () => {
      off("workspace:deleted", handleWorkspaceDeleted);
    };
  }, [currentUser?.id, dispatch, id, navigate, on, off]);

  /* ── Navigation definition — same routes, new icons preserved ─────────── */
  const navigation = [
    { name: "Canvas", href: `/workspace/${id}/canvas`, icon: LayoutDashboard },
    { name: "Tasks", href: `/workspace/${id}/tasks`, icon: Milestone },
    { name: "Chat", href: `/workspace/${id}/chat`, icon: MessageSquare },
    { name: "Members", href: `/workspace/${id}/members`, icon: Users },
    { name: "History", href: `/workspace/${id}/history`, icon: History },
    { name: "Settings", href: `/workspace/${id}/settings`, icon: Settings },
  ];

  const isOnline = status === "connected";

  if (error && !loading && activeWorkspace?.id !== id) {
    return (
      <div className="flex min-h-[100dvh] flex-col items-center justify-center gap-4 bg-[color:var(--background)] px-6 text-center text-[color:var(--foreground)]">
        <h1 className="text-xl font-semibold">We couldn&apos;t open this workspace</h1>
        <p className="max-w-md text-sm text-[color:var(--foreground-muted)]">
          {error}. It may have been deleted, or you may not have access to it.
        </p>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => dispatch(fetchWorkspaceById({ workspaceId: id, force: true }))}
            className="cursor-pointer rounded-lg border border-[color:var(--border)] px-4 py-2 text-sm font-medium"
          >
            Try again
          </button>
          <Link
            to="/dashboard"
            className="rounded-lg bg-[color:var(--primary)] px-4 py-2 text-sm font-semibold text-[color:var(--primary-foreground)]"
          >
            Back to dashboard
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-[100dvh] flex-col overflow-hidden bg-[color:var(--background)] text-[color:var(--foreground)]">
      <header className="mat-strip relative z-10 flex h-14 shrink-0 items-center gap-3 px-3 lg:gap-5 lg:pl-6 lg:pr-5">
        <WorkspaceTabs navigation={navigation} />
        <NavLink to="/dashboard" className="-m-2 p-2 lg:hidden" aria-label="Back to dashboard">
          <ArrowLeft className="h-5 w-5" />
        </NavLink>

        <h1 className="min-w-0 flex-1 truncate text-[15px] font-medium" title={activeWorkspace?.title}>
          {activeWorkspace?.title || "Loading…"}
        </h1>

        {!isOnline && (
          <span role="status" className="hidden shrink-0 rounded-[3px] bg-[color:var(--note)] px-2 py-0.5 text-[13px] font-medium capitalize text-[color:var(--note-ink)] sm:block">
            {status}
          </span>
        )}

        {presenceUsers.length > 0 && (
          <div className="hidden shrink-0 items-center md:flex" aria-label="People here now">
            {presenceUsers.slice(0, 5).map((user) => {
              const name = user.name || user.email || "?";
              return (
                <span
                  key={user.userId}
                  title={name}
                  className="-ml-1.5 grid h-8 w-8 place-items-center rounded-full border-2 border-white text-[13px] font-semibold text-[#14211E]"
                  style={{ backgroundColor: getPersonColor(user.userId) }}
                >
                  {getInitials(name)}
                </span>
              );
            })}
            {presenceUsers.length > 5 && <span className="ml-2 text-sm">+{presenceUsers.length - 5}</span>}
          </div>
        )}

        <div className="flex shrink-0 items-center gap-2">
          <ThemeToggle variant="icon" />
          <InvitationInboxMenu />
          <AccountMenu />
        </div>
      </header>

      <main className="relative min-h-0 flex-1 overflow-auto">
        <Outlet context={{ presenceUsers }} />
      </main>
      <MobileBottomNav navigation={navigation} />
    </div>
  );
}
