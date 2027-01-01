import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ArrowDown } from "lucide-react";

import { groupMessages } from "@/lib/workspace-chat.format";
import { DeleteMessageDialog } from "./DeleteMessageDialog";
import { Message } from "./Message";

const NEAR_BOTTOM = 160;

// Mount with the channel's id as key: each channel opens at its last message.
export function MessageList({ messages, currentUserId, canWrite, memberNames, nodesById, onOpenNode, onEdit, onDelete }) {
  const scrollRef = useRef(null);
  const atBottomRef = useRef(true);
  const [hasNew, setHasNew] = useState(false);
  const [deleting, setDeleting] = useState(null);
  const grouped = useMemo(() => groupMessages(messages), [messages]);
  const last = messages.at(-1);

  const scrollToEnd = (behavior) => {
    const element = scrollRef.current;
    element.scrollTo({ top: element.scrollHeight, behavior });
    setHasNew(false);
  };

  useLayoutEffect(() => {
    scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, []);

  // A new message scrolls into view, unless someone is reading further up.
  const seenRef = useRef(last?.id);
  useEffect(() => {
    if (!last || last.id === seenRef.current) return;
    seenRef.current = last.id;
    if (atBottomRef.current || last.user.id === currentUserId) scrollToEnd("smooth");
    else setHasNew(true);
  }, [currentUserId, last]);

  const handleScroll = ({ currentTarget: element }) => {
    atBottomRef.current = element.scrollHeight - element.scrollTop - element.clientHeight < NEAR_BOTTOM;
    if (atBottomRef.current) setHasNew(false);
  };

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <div ref={scrollRef} onScroll={handleScroll} role="log" aria-label="Messages" tabIndex={0} className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-4 pb-4 -outline-offset-2 sm:px-6">
        {grouped.map((message) => (
          <div key={message.id}>
            {message.showDateSeparator && (
              <p className="sticky top-2 z-10 mx-auto mt-5 w-fit masking-tape px-5 py-0.5 text-[15px]">{message.dateLabel}</p>
            )}
            <Message
              message={message}
              isOwn={message.user.id === currentUserId}
              canWrite={canWrite}
              memberNames={memberNames}
              nodesById={nodesById}
              onOpenNode={onOpenNode}
              onEdit={onEdit}
              onDelete={setDeleting}
            />
          </div>
        ))}
      </div>
      {hasNew && (
        <button type="button" onClick={() => scrollToEnd("smooth")} className="tool-tray sheet-in absolute bottom-3 left-1/2 flex min-h-11 -translate-x-1/2 cursor-pointer items-center gap-2 px-4 text-[15px]">
          <ArrowDown aria-hidden="true" className="h-4 w-4" />
          New messages
        </button>
      )}
      <DeleteMessageDialog
        open={Boolean(deleting)}
        onCancel={() => setDeleting(null)}
        onConfirm={() => {
          onDelete(deleting);
          setDeleting(null);
        }}
      />
    </div>
  );
}
