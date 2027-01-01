import { ChevronDown } from "lucide-react";

import {
  DropdownMenu, DropdownMenuContent, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ASSIGNABLE_ROLES, ROLE_HELP } from "@/lib/workspace/members";

export function RolePicker({ name, role, disabled, onChange }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger disabled={disabled} aria-label={`Role of ${name}: ${role}`} className="role-button">
        {role}
        <ChevronDown aria-hidden="true" className="h-4 w-4" />
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-72">
        <DropdownMenuRadioGroup value={role} onValueChange={(next) => next !== role && onChange(next)}>
          {ASSIGNABLE_ROLES.map((option) => (
            <DropdownMenuRadioItem key={option} value={option} closeOnClick className="min-h-12 cursor-pointer py-2 pl-2.5 pr-9">
              <span>
                <span className="block text-[15px] font-medium">{option}</span>
                <span className="block text-[14px] text-[color:var(--foreground-muted)]">{ROLE_HELP[option]}</span>
              </span>
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
