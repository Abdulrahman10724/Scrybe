import { cn } from "@/lib/utils";

// A wooden clipboard with one sheet of paper under its metal clip.
export function Clipboard({ title, count, over, sheetRef, children }) {
  return (
    <section aria-label={title} className="clipboard">
      <svg aria-hidden="true" viewBox="0 0 124 54" className="absolute -top-5 left-1/2 z-10 w-[112px] -translate-x-1/2">
        <path d="M44 20a18 18 0 0 1 36 0v6H44z" fill="#DDE4E1" />
        <circle cx="62" cy="17" r="7" fill="#7F5433" />
        <path d="M12 24h100l8 26H4z" fill="#C7CFCC" />
        <path d="M12 24h100l2 7H10z" fill="#F6F9F8" />
        <path d="M5 45h114l1 5H4z" fill="#84908C" />
      </svg>
      <div ref={sheetRef} className={cn("clipboard-sheet", over && "is-over")}>
        <h2 className="mb-4 flex items-baseline justify-between border-b-[3px] border-current px-0.5 pb-1.5 text-[22px] font-semibold leading-tight">
          {title}
          {count !== undefined && <span className="font-hand text-[19px] font-medium">{count}</span>}
        </h2>
        {children}
      </div>
    </section>
  );
}
