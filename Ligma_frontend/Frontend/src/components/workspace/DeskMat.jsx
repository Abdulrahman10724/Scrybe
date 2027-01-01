import { cn } from "@/lib/utils";
import { getPersonColor } from "@/lib/person-color";

// A workspace drawn as a small cutting mat: its name on tape, its description
// on a note. The note's colour belongs to the workspace, here and in the list.
export function DeskMat({ id, title, description, large, className, children }) {
  return (
    <div className={cn("desk-mat", large && "is-large", className)}>
      <h3 className={cn("masking-tape w-fit max-w-[calc(100%-2.5rem)] -rotate-1 truncate px-4 py-1", large ? "text-[24px]" : "text-[18px]")}>
        {title}
      </h3>
      {description ? (
        <p className="desk-note" style={{ backgroundColor: getPersonColor(id) }}>
          <span className={large ? "line-clamp-6" : "line-clamp-3"}>{description}</span>
        </p>
      ) : (
        <p className="mt-4 text-[15px]">No description</p>
      )}
      {children}
    </div>
  );
}
