import { useRef, useState } from "react";

import { NOTE_SIZE } from "@/lib/landing/desk";
import { DeskPaper } from "../DeskPaper";
import { PersonCursor } from "../PersonCursor";

const MESSAGE_MAX = 140;

export function TeamStation({ mine, text, isActive }) {
  const stage = useRef(null);
  const own = useRef(null);
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState("");
  const [found, setFound] = useState(0);

  // Your own pointer gets a name too: this is what the others would see.
  const followPointer = (event) => {
    if (event.pointerType !== "mouse") return;
    const box = stage.current.getBoundingClientRect();
    own.current.style.transform = `translate(${event.clientX - box.left}px, ${event.clientY - box.top}px)`;
    own.current.style.opacity = 1;
  };
  const send = (event) => {
    event.preventDefault();
    const message = draft.trim();
    if (!message) return;
    setMessages((list) => [...list.slice(-1), { id: Date.now(), message }]);
    setDraft("");
  };

  return (
    <div className="team-stage" ref={stage} onPointerMove={followPointer} onPointerLeave={() => { own.current.style.opacity = 0; }} data-active={isActive || undefined}>
      <div className="station-copy">
        <h2>Everybody at the same desk</h2>
        <p className="lead">You see each person's pointer, what they move and what they draw, the moment they do it.</p>
      </div>

      <div className="team-note">
        <svg className="team-ring" viewBox="0 0 320 250" aria-hidden="true"><path pathLength="1" d="M96 216C34 196 16 140 40 96C72 38 150 14 214 26C286 40 316 100 290 158C264 216 180 240 84 222" /></svg>
        <div className="note-place" data-note-slot="" data-tilt="2">
          <div className="team-carry">
            <DeskPaper item={{ ...mine, ...NOTE_SIZE, text, tilt: 2 }} key={found} className={`companion ${found ? "is-found" : ""}`} />
          </div>
        </div>
        <PersonCursor name="Ayesha" className="team-ayesha" />
        <PersonCursor name="Bilal" className="team-bilal" />
      </div>

      <div className="paper-sheet team-chat">
        <h3 className="text-[18px] font-semibold">Chat</h3>
        <p className="text-[15px] text-[color:var(--foreground-secondary)]">Link a note and everybody lands on it.</p>
        <ul className="mt-4 grid gap-3.5" aria-live="polite">
          <li>
            <p className="chat-name">Ayesha</p>
            <p className="chat-slip" style={{ "--paper": "#FF9A83" }}>
              <b>@You</b> can you take this one?
              <button type="button" className="note-link bg-[#FFD84A]" onClick={() => setFound((count) => count + 1)} aria-label={`Show the note: ${text}`}>{text}</button>
            </p>
          </li>
          {messages.map(({ id, message }) => (
            <li key={id} className="text-right">
              <p className="chat-name">You</p>
              <p className="chat-slip" style={{ "--paper": "#FFD84A" }}>{message}</p>
            </li>
          ))}
        </ul>
        <form className="mt-auto flex items-end gap-2 pt-4" onSubmit={send}>
          <input className="composer-input" value={draft} maxLength={MESSAGE_MAX} onChange={(event) => setDraft(event.target.value)} aria-label="Answer Ayesha" placeholder="Answer Ayesha" />
          <button type="submit" className="ink-button">Send</button>
        </form>
      </div>
      <span ref={own} className="own-cursor" aria-hidden="true"><b>You</b></span>
    </div>
  );
}
