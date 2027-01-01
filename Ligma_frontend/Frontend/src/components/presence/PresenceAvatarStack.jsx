import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { getPersonColor } from "@/lib/person-color";
import { getInitials } from "@/lib/presence-zone.utils";

export default function PresenceAvatarStack({ users = [], emptyLabel = "Nobody here", max = 4, size = "md" }) {
  if (!users.length) {
    return <p className="text-sm text-[color:var(--foreground-muted)]">{emptyLabel}</p>;
  }

  return (
    <TooltipProvider delay={100}>
      <div className="flex items-center">
        {users.slice(0, max).map((user) => {
          const name = user.name || user.email || "?";
          const userId = user.userId || user.id;
          return (
            <Tooltip key={userId}>
              <TooltipTrigger
                aria-label={name}
                className={cn(
                  "-ml-1.5 grid place-items-center rounded-full border-2 border-white font-semibold text-[#14211E] first:ml-0",
                  size === "sm" ? "h-7 w-7 text-xs" : "h-9 w-9 text-sm",
                )}
                style={{ backgroundColor: getPersonColor(userId) }}
              >
                {getInitials(name)}
              </TooltipTrigger>
              <TooltipContent>
                {name}
                {user.role ? `, ${user.role}` : ""}
              </TooltipContent>
            </Tooltip>
          );
        })}
        {users.length > max && <span className="ml-1.5 text-sm">+{users.length - max}</span>}
      </div>
    </TooltipProvider>
  );
}
