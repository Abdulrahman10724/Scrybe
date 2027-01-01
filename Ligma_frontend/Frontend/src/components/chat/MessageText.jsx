import { useMemo } from "react";

import { getPaperFill } from "@/lib/canvas/note-paper";
import { splitMentions, splitMessageContent } from "@/lib/workspace-chat.utils";

// A message's words, with people marked and linked notes drawn as small notes.
export function MessageText({ content, memberNames, nodesById, onOpenNode }) {
  const parts = useMemo(() => splitMessageContent(content), [content]);

  return (
    <p className="whitespace-pre-wrap break-words text-[16px] leading-relaxed">
      {parts.map((part, index) => {
        if (part.type === "node") {
          const node = nodesById.get(part.id);
          return (
            <button
              key={index}
              type="button"
              onClick={() => onOpenNode(part.id)}
              title="Show on the canvas"
              className="note-link"
              style={{ backgroundColor: getPaperFill(node?.type === "sticky" ? node.data?.fill : "#FDFDFB") }}
            >
              {part.label}
            </button>
          );
        }
        return splitMentions(part.value, memberNames).map(({ text, mention }, i) =>
          mention ? <span key={`${index}-${i}`} className="mention">{text}</span> : text,
        );
      })}
    </p>
  );
}
