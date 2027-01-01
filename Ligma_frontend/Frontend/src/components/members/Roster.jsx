import { UserMinus } from "lucide-react";

import { MemberAvatar } from "@/components/tasks/MemberAvatar";
import { getMemberName } from "@/lib/person-color";
import { formatDay } from "@/lib/workspace/format";
import { RolePicker } from "./RolePicker";

function RosterRow({ member, isSelf, isHere, canManage, saving, onChangeRole, onRemove }) {
  const name = getMemberName(member);
  const canChange = canManage && !isSelf && !member.isOwner;

  return (
    <li className="roster-row">
      <MemberAvatar member={member} className="h-11 w-11 text-[15px]" />
      <div className="min-w-0">
        <p className="truncate font-[family-name:var(--font-hand)] text-[19px] leading-snug">
          {name}
          {isSelf && <span className="font-sans text-[15px] text-[color:var(--foreground-muted)]"> (you)</span>}
        </p>
        {isHere && <p className="text-[14px] font-medium text-[color:var(--success)]">Here now</p>}
      </div>
      <p className="roster-email truncate text-[15px]" title={member.email}>{member.email}</p>
      <div className="roster-role text-[15px]">
        {canChange ? (
          <RolePicker name={name} role={member.role} disabled={saving} onChange={(role) => onChangeRole(member.userId, role)} />
        ) : (
          <span>{member.role}{member.isOwner && " (owner)"}</span>
        )}
      </div>
      <p className="roster-joined text-[15px] text-[color:var(--foreground-secondary)]">
        <span className="min-[900px]:sr-only">Joined </span>
        {formatDay(member.joinedAt) || "—"}
      </p>
      <div className="roster-remove">
        {canChange && (
          <button type="button" onClick={() => onRemove(member)} aria-label={`Remove ${name}`} className="paper-button is-danger !px-2.5">
            <UserMinus aria-hidden="true" className="h-4 w-4" />
            Remove
          </button>
        )}
      </div>
    </li>
  );
}

// The sign-in sheet: everybody who has a place at this workspace.
export function Roster({ members, currentUserId, hereIds, canManage, saving, onChangeRole, onRemove }) {
  return (
    <div className="paper-sheet py-2">
      <div aria-hidden="true" className="roster-row roster-head">
        <span>Member</span>
        <span>Email</span>
        <span>Role</span>
        <span>Joined</span>
      </div>
      <ul aria-label="Members">
        {members.map((member) => (
          <RosterRow
            key={member.id || member.userId}
            member={member}
            isSelf={member.userId === currentUserId}
            isHere={hereIds.has(member.userId)}
            canManage={canManage}
            saving={saving}
            onChangeRole={onChangeRole}
            onRemove={onRemove}
          />
        ))}
      </ul>
    </div>
  );
}
