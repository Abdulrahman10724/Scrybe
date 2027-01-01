import { useId } from "react";

import { cn } from "@/lib/utils";

export function SettingsSection({ title, description, action, isDanger, className, children }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className={cn("paper-sheet px-4 py-5 sm:px-6", className)}>
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
        <div className="min-w-0">
          <h3 id={id} className={cn("text-[20px] font-semibold leading-tight", isDanger && "text-[color:var(--danger)]")}>{title}</h3>
          {description && <p className="mt-1 max-w-prose text-[15px] text-[color:var(--foreground-muted)]">{description}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}
