import { useEffect, useMemo, useState } from "react";
import { useOutletContext, useParams } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";

import { ChannelList } from "@/components/chat/ChannelList";
import { ChatHeader } from "@/components/chat/ChatHeader";
import { ChatNotice, MessagesLoading } from "@/components/chat/ChatStates";
import { Conversation } from "@/components/chat/Conversation";
import { CreateChannelDialog } from "@/components/chat/CreateChannelDialog";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import useWorkspaceChat from "@/hooks/useWorkspaceChat";
import useWorkspaceRole from "@/hooks/useWorkspaceRole";
import { fetchCanvasNodes, selectAllCanvasNodes } from "@/redux/canvasSlice";
import { fetchWorkspaceMembers } from "@/redux/memberSlice";

export default function ChatPage() {
  const { id: workspaceId } = useParams();
  const dispatch = useDispatch();
  const { canEditWorkspace } = useWorkspaceRole();
  const currentUser = useSelector((state) => state.auth.user);
  const members = useSelector((state) => state.members.list);
  const hasNodes = useSelector((state) => selectAllCanvasNodes(state).length > 0);
  // Kept by the workspace shell: presence is only broadcast when it changes.
  const { presenceUsers = [] } = useOutletContext() || {};
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isListOpen, setIsListOpen] = useState(false); // on small screens

  const chat = useWorkspaceChat(workspaceId);
  const { channels: storedChannels, unreadByChannel, activeChannelId, loadingChannels, errorChannels } = chat;

  useEffect(() => {
    if (workspaceId) dispatch(fetchWorkspaceMembers(workspaceId));
  }, [dispatch, workspaceId]);

  // Notes that can be linked: only if the canvas is not loaded already.
  useEffect(() => {
    if (!workspaceId || hasNodes) return undefined;
    const request = dispatch(fetchCanvasNodes(workspaceId));
    return () => request.abort();
  }, [dispatch, hasNodes, workspaceId]);

  const channels = useMemo(
    () => storedChannels.map((channel) => ({ ...channel, unreadCount: unreadByChannel[channel.id] || 0 })),
    [storedChannels, unreadByChannel],
  );
  const activeChannel = channels.find((channel) => channel.id === activeChannelId) || channels[0] || null;
  const otherUnread = channels.reduce((sum, channel) => sum + (channel.id === activeChannel?.id ? 0 : channel.unreadCount), 0);
  const onlineUsers = presenceUsers.map((user) => {
    const member = members.find((entry) => entry.userId === user.userId);
    return { ...user, role: member?.role || (member?.isOwner ? "Lead" : null) };
  });

  const list = (
    <ChannelList
      channels={channels}
      activeChannelId={activeChannel?.id}
      canCreate={canEditWorkspace}
      onSelect={(channelId) => {
        chat.selectChannel(channelId);
        setIsListOpen(false);
      }}
      onCreate={() => {
        setIsListOpen(false);
        setIsCreateOpen(true);
      }}
    />
  );

  return (
    <div className="mat-floor h-full">
      <div className="mx-auto flex h-full max-w-[1280px] p-2 sm:p-4 lg:p-6">
        <div className="hidden w-[280px] shrink-0 pt-4 lg:block">{channels.length > 0 && list}</div>

        <section aria-label={activeChannel ? `#${activeChannel.name}` : "Chat"} className="paper-sheet chat-pad min-w-0 flex-1">
          {activeChannel ? (
            <>
              <ChatHeader
                channel={activeChannel}
                membersCount={members.length}
                onlineUsers={onlineUsers}
                otherUnread={otherUnread}
                onOpenChannels={() => setIsListOpen(true)}
              />
              <Conversation workspaceId={workspaceId} channel={activeChannel} chat={chat} currentUser={currentUser} canWrite={canEditWorkspace} />
            </>
          ) : errorChannels ? (
            <ChatNotice title="The chat didn't load" action={{ label: "Try again", onClick: chat.refreshChannels }}>{errorChannels}</ChatNotice>
          ) : loadingChannels ? (
            <MessagesLoading />
          ) : (
            <ChatNotice
              title="No channels yet"
              action={canEditWorkspace ? { label: "Create the first channel", onClick: () => setIsCreateOpen(true) } : null}
            >
              A channel is one place to talk about one thing.
            </ChatNotice>
          )}
        </section>
      </div>

      <Sheet open={isListOpen} onOpenChange={setIsListOpen}>
        <SheetContent side="left" className="mat-floor w-[88vw] max-w-[340px] pb-4 pl-4 pt-4">
          <SheetTitle className="text-[18px] font-semibold text-[color:var(--mat-ink)]">Channels</SheetTitle>
          <div className="min-h-0 flex-1">{list}</div>
        </SheetContent>
      </Sheet>

      <CreateChannelDialog
        open={isCreateOpen}
        onOpenChange={setIsCreateOpen}
        onSubmit={async (payload) => {
          const result = await chat.createChannel(payload);
          if (result.meta.requestStatus === "fulfilled") setIsCreateOpen(false);
        }}
      />
    </div>
  );
}
