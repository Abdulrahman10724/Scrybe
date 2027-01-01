import { useEffect, useMemo, useRef, useState } from "react";
import { X } from "lucide-react";

import useWorkspaceChat from "@/hooks/useWorkspaceChat";
import useWorkspaceRole from "@/hooks/useWorkspaceRole";
import { ChatNotice, MessagesLoading } from "./ChatStates";
import { Conversation } from "./Conversation";

// The team chat beside the canvas. It loads the first time it is opened, not
// on every canvas visit, and then stays mounted so reopening is instant.
export default function CanvasChatDrawer({ workspaceId, open, onClose, currentUser }) {
  const [opened, setOpened] = useState(open);
  if (open && !opened) setOpened(true);
  if (!opened) return null;
  return <CanvasChatPanel workspaceId={workspaceId} open={open} onClose={onClose} currentUser={currentUser} />;
}

function CanvasChatPanel({ workspaceId, open, onClose, currentUser }) {
  const { canEditWorkspace } = useWorkspaceRole();
  const chat = useWorkspaceChat(workspaceId);
  const { channels, activeChannelId, unreadByChannel } = chat;
  const activeChannel = channels.find((channel) => channel.id === activeChannelId) || channels[0] || null;
  const sortedChannels = useMemo(() => [...channels].sort((a, b) => a.name.localeCompare(b.name)), [channels]);

  const activeTabRef = useRef(null);
  useEffect(() => {
    activeTabRef.current?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [activeChannel?.id, open]);

  if (!open) return null;

  return (
    <section aria-label="Team chat" className="canvas-chat-drawer chat-pad drawer-slide-in">
      <header className="flex items-center justify-between gap-2 border-b-2 border-[color:var(--foreground)] py-1.5 pl-4 pr-2">
        <h2 className="truncate text-[18px] font-semibold">{activeChannel ? `#${activeChannel.name}` : "Chat"}</h2>
        <button type="button" onClick={onClose} aria-label="Close chat" title="Close chat" className="grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-[4px] hover:bg-[color:var(--surface-hover)]">
          <X aria-hidden="true" className="h-5 w-5" />
        </button>
      </header>

      {sortedChannels.length > 1 && (
        <nav aria-label="Channels" className="flex shrink-0 gap-1 overflow-x-auto border-b border-[color:var(--border)] px-3 py-1.5">
          {sortedChannels.map((channel) => (
            <button
              key={channel.id}
              ref={channel.id === activeChannel.id ? activeTabRef : undefined}
              type="button"
              aria-current={channel.id === activeChannel.id ? "true" : undefined}
              onClick={() => chat.selectChannel(channel.id)}
              className="channel-chip"
            >
              #{channel.name}
              {unreadByChannel[channel.id] > 0 && <span className="unread-count">{unreadByChannel[channel.id]}</span>}
            </button>
          ))}
        </nav>
      )}

      {activeChannel ? (
        <Conversation workspaceId={workspaceId} channel={activeChannel} chat={chat} currentUser={currentUser} canWrite={canEditWorkspace} />
      ) : chat.errorChannels ? (
        <ChatNotice title="The chat didn't load" action={{ label: "Try again", onClick: chat.refreshChannels }}>{chat.errorChannels}</ChatNotice>
      ) : chat.loadingChannels ? (
        <MessagesLoading />
      ) : (
        <ChatNotice title="No channels yet">Create the first one on the Chat page.</ChatNotice>
      )}
    </section>
  );
}
