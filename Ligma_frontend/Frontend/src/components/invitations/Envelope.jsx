import { formatDayAndTime } from "@/lib/workspace/format";

// An invitation that is still on its way: who it is for, and the role as a stamp.
export function Envelope({ invitation, children }) {
  const [name, domain] = invitation.email.split("@");
  const expires = formatDayAndTime(invitation.expiresAt);
  return (
    <li className="envelope">
      <div className="flex items-start justify-between gap-4">
        <p className="min-w-0 pt-1 font-[family-name:var(--font-hand)] text-[18px] leading-snug break-words">{name}<wbr />@{domain}</p>
        <span className="postage">{invitation.role}</span>
      </div>
      <div className="mt-auto flex items-end justify-between gap-4 pt-4">
        <p className="text-[14px]">{expires ? `Expires ${expires}` : "No expiry date"}</p>
        {children}
      </div>
    </li>
  );
}
