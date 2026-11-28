import { Check } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "../../ui/dialog";
import { Button } from "../../ui/button";

// Choose which contributors may edit the selected node.
export default function NodePermissionsDialog({
  members,
  isPermissionsOpen,
  setIsPermissionsOpen,
  savingPermissions,
  handleSavePermissions,
  draftAllowedUserIds,
  toggleDraftPermission,
}) {
  return (
    <Dialog open={isPermissionsOpen} onOpenChange={setIsPermissionsOpen}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Node permissions</DialogTitle>
          <DialogDescription>
            Choose which workspace members can edit this node. Leave everyone
            unchecked to allow all contributors.
          </DialogDescription>
        </DialogHeader>

        <div className="max-h-72 space-y-1 overflow-y-auto py-2">
          {members
            .filter((member) => member.isOwner || member.role === "Lead")
            .map((leadMember) => (
              <div
                key={leadMember.userId}
                className="flex items-center justify-between rounded-lg px-3 py-2 text-sm text-[color:var(--text-secondary)]"
              >
                <div className="flex items-center gap-2">
                  <span className="font-medium text-[color:var(--text-primary)]">
                    {leadMember.name}
                  </span>
                  <span className="text-xs">(Lead)</span>
                </div>
                <span className="text-xs italic">Always has access</span>
              </div>
            ))}

          {members.filter((member) => member.role === "Contributor")
            .length === 0 && (
            <p className="px-3 py-4 text-center text-sm text-[color:var(--text-secondary)]">
              No contributors in this workspace yet.
            </p>
          )}

          {members
            .filter((member) => member.role === "Contributor")
            .map((member) => {
              const isSelected = draftAllowedUserIds.includes(member.userId);
              return (
                <button
                  key={member.userId}
                  type="button"
                  onClick={() => toggleDraftPermission(member.userId)}
                  className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm hover:bg-[color:var(--bg-primary)] transition-colors"
                >
                  <div className="flex items-center gap-2">
                    <span className="text-[color:var(--text-primary)]">
                      {member.name}
                    </span>
                    <span className="text-xs text-[color:var(--text-secondary)]">
                      {member.email}
                    </span>
                  </div>
                  <span
                    className={`flex h-5 w-5 items-center justify-center rounded border transition-colors ${
                      isSelected
                        ? "bg-[color:var(--accent)] border-[color:var(--accent)]"
                        : "border-[color:var(--border)]"
                    }`}
                  >
                    {isSelected && (
                      <Check
                        className="h-3.5 w-3.5 text-white"
                        strokeWidth={3}
                      />
                    )}
                  </span>
                </button>
              );
            })}
        </div>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => setIsPermissionsOpen(false)}
            disabled={savingPermissions}
          >
            Cancel
          </Button>
          <Button
            onClick={handleSavePermissions}
            disabled={savingPermissions}
          >
            {savingPermissions ? "Saving..." : "Save"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
