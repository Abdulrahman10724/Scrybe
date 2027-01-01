import { INKS } from "@/lib/landing/desk";

// A teammate's pointer with their name, as on the canvas.
export function PersonCursor({ name, className = "", ...props }) {
  return (
    <span className={`person-cursor ${className}`} style={{ "--ink": INKS[name] }} aria-hidden="true" {...props}>
      <svg width="20" height="22" viewBox="0 0 20 22"><path d="M2 1.5L17.5 11L10 12.6L6.2 19.6Z" fill="var(--ink)" stroke="#14211E" strokeWidth="1.5" strokeLinejoin="round" /></svg>
      <b>{name}</b>
    </span>
  );
}
