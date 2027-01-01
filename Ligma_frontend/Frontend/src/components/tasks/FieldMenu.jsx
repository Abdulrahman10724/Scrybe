import { ChevronDown } from "lucide-react";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

// A button that opens a list to pick one value from. options: [{ value, label,
// icon }], where the value null means "none". `compact` is the small version on
// a card: just the icon, plus the value's name when there is one to show.
export function FieldMenu({ label, value, options, onChange, disabled, compact, iconOnly }) {
  const selected = options.find((option) => option.value === (value ?? null)) || options[0];
  const showLabel = !compact || (selected.value !== null && !iconOnly);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        disabled={disabled}
        aria-label={`${label}: ${selected.label}`}
        title={compact ? `${label}: ${selected.label}` : undefined}
        className={compact ? "card-chip" : "field-button"}
      >
        {selected.icon}
        {showLabel && <span className="truncate">{selected.label}</span>}
        {!disabled && !compact && <ChevronDown aria-hidden="true" className="ml-auto h-4 w-4 shrink-0" />}
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-auto min-w-52 max-w-72">
        <DropdownMenuRadioGroup value={selected.value} onValueChange={onChange}>
          {options.map((option) => (
            <DropdownMenuRadioItem
              key={String(option.value)}
              value={option.value}
              closeOnClick
              className="min-h-10 gap-2.5 pl-2.5 pr-9 text-[15px]"
            >
              {option.icon}
              <span className="truncate">{option.label}</span>
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
