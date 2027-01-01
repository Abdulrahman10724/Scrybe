import { ChevronDown } from "lucide-react";

import PresenceAvatarStack from "@/components/presence/PresenceAvatarStack";

const plural = (count, word) => `${count} ${word}${count === 1 ? "" : "s"}`;

export function ChatHeader({ channel, membersCount, onlineUsers, otherUnread, onOpenChannels }) {
  return (
    <header className="flex items-center justify-between gap-4 border-b-2 border-[color:var(--foreground)] px-4 pb-3 pt-4 sm:px-6">
      <div className="min-w-0">
        <h1 className="hidden truncate text-[22px] font-semibold leading-tight lg:block">#{channel.name}</h1>
        <button
          type="button"
          onClick={onOpenChannels}
          aria-haspopup="dialog"
          className="-ml-2 flex min-h-11 max-w-[calc(100%+0.5rem)] cursor-pointer items-center gap-1.5 rounded-[4px] px-2 text-[20px] font-semibold hover:bg-[color:var(--surface-hover)] lg:hidden"
        >
          <span className="truncate">#{channel.name}</span>
          <ChevronDown aria-hidden="true" className="h-5 w-5 shrink-0" />
          <span className="sr-only">Change channel</span>
          {otherUnread > 0 && <span className="unread-count ml-1">{otherUnread > 99 ? "99+" : otherUnread}</span>}
        </button>
        {channel.description && <p className="truncate text-[15px] text-[color:var(--foreground-muted)]">{channel.description}</p>}
      </div>
      <div className="flex shrink-0 items-center gap-3 text-[14px] text-[color:var(--foreground-secondary)]">
        <p className="text-right leading-snug">
          <span className="block">{plural(membersCount, "member")}</span>
          <span className="block">{onlineUsers.length} here now</span>
        </p>
        {onlineUsers.length > 0 && (
          <div className="hidden sm:block">
            <PresenceAvatarStack users={onlineUsers} size="sm" />
          </div>
        )}
      </div>
    </header>
  );
}
