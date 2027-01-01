import { useEffect, useState } from "react";
import { EyeOff, Trash2 } from "lucide-react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate, useParams } from "react-router-dom";

import { InvitationSettings } from "@/components/settings/InvitationSettings";
import { SettingsSection } from "@/components/settings/SettingsSection";
import { ThemePicker } from "@/components/settings/ThemePicker";
import { WorkspaceDetails } from "@/components/settings/WorkspaceDetails";
import { Button } from "@/components/ui/button";
import { FormError } from "@/components/ui/form-field";
import DeleteWorkspaceDialog from "@/components/workspace/DeleteWorkspaceDialog";
import HideWorkspaceDialog from "@/components/workspace/HideWorkspaceDialog";
import { fetchWorkspaceById } from "@/redux/workspaceSlice";

export default function SettingsPage() {
  const { id } = useParams();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { activeWorkspace, error } = useSelector((state) => state.workspace);
  const currentUserId = useSelector((state) => state.auth.user?.id);
  const [dialog, setDialog] = useState(null); // "hide" | "delete"

  const workspace = activeWorkspace?.id === id ? activeWorkspace : null;
  const isOwner = Boolean(workspace && currentUserId && workspace.ownerId === currentUserId);

  useEffect(() => {
    if (id) dispatch(fetchWorkspaceById(id));
  }, [dispatch, id]);

  const dialogProps = (name) => ({
    workspace,
    open: dialog === name,
    onOpenChange: (open) => setDialog(open ? name : null),
    onSuccess: () => navigate("/dashboard"),
  });

  return (
    <div className="mat-floor min-h-full">
      <div className="mx-auto max-w-[1160px] px-3 pb-24 pt-6 sm:px-6">
        <h2 className="mb-6 text-[28px] font-semibold leading-tight text-[color:var(--mat-ink)]">Workspace settings</h2>

        {workspace ? (
          <div className="grid gap-6">
            <WorkspaceDetails key={id} workspace={workspace} canEdit={isOwner} />
            <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
              <div className="grid gap-6">
                <InvitationSettings workspaceId={id} isOwner={isOwner} />
              </div>
              <div className="grid gap-6">
                <SettingsSection title="Appearance" description="Only changes what you see, on this device.">
                  <ThemePicker />
                </SettingsSection>
                <SettingsSection title="Hide this workspace" description="It leaves your list only. Nothing is deleted, and you can bring it back at any time.">
                  <button type="button" onClick={() => setDialog("hide")} className="paper-button mt-4">
                    <EyeOff aria-hidden="true" className="h-4 w-4" />
                    Hide
                  </button>
                </SettingsSection>
                {isOwner && (
                  <SettingsSection isDanger title="Delete this workspace" description="Deletes the workspace and everything in it for everyone. You can't undo this.">
                    <Button variant="destructive" size="lg" onClick={() => setDialog("delete")} className="mt-4">
                      <Trash2 aria-hidden="true" />
                      Delete
                    </Button>
                  </SettingsSection>
                )}
              </div>
            </div>
          </div>
        ) : error ? (
          <FormError>{error}</FormError>
        ) : (
          <div role="status" className="paper-sheet skeleton-pulse grid h-72 place-content-center text-[16px]">Loading settings</div>
        )}
      </div>

      <HideWorkspaceDialog {...dialogProps("hide")} />
      <DeleteWorkspaceDialog {...dialogProps("delete")} />
    </div>
  );
}
