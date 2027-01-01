import { cn } from "@/lib/utils";
import { getMemberName, getPersonColor } from "@/lib/person-color";
import { getInitials } from "@/lib/presence-zone.utils";

export function MemberAvatar({ member, className }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "grid h-7 w-7 shrink-0 place-items-center rounded-full border-2 border-white text-[11px] font-semibold text-[#14211E]",
        className,
      )}
      style={{ backgroundColor: getPersonColor(member.userId || member.id) }}
    >
      {getInitials(getMemberName(member))}
    </span>
  );
}
