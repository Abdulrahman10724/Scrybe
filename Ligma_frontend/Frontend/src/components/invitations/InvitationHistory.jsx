import { formatDayAndTime } from "@/lib/workspace/format";

const STATUS_COLOR = {
  Accepted: "var(--success)",
  Rejected: "var(--danger)",
  Revoked: "var(--danger)",
};

export function InvitationHistory({ invitations }) {
  return (
    <ul className="mt-3 divide-y divide-[color:var(--border)]">
      {invitations.map(({ id, email, role, status, expiresAt }) => (
        <li key={id} className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-0.5 py-3">
          <div className="min-w-0">
            <p className="text-[16px] [overflow-wrap:anywhere]">{email}</p>
            <p className="text-[14px] text-[color:var(--foreground-muted)]">
              {role}{expiresAt && `, link valid until ${formatDayAndTime(expiresAt)}`}
            </p>
          </div>
          <p className="text-[15px] font-semibold" style={{ color: STATUS_COLOR[status] }}>{status}</p>
        </li>
      ))}
    </ul>
  );
}
