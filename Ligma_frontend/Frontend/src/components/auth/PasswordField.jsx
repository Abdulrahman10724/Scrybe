import { Eye, EyeOff } from "lucide-react";

import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";

// `onToggle` is left out for a second field that follows the first one.
export function PasswordField({ label, error, isShown, onToggle, ...inputProps }) {
  const Icon = isShown ? EyeOff : Eye;
  return (
    <FormField label={label} error={error}>
      {(field) => (
        <div className="relative">
          <Input {...field} {...inputProps} type={isShown ? "text" : "password"} className={`auth-input ${onToggle ? "pr-12" : ""}`} />
          {onToggle && (
            <button type="button" className="auth-eye" onClick={onToggle} aria-label={isShown ? "Hide password" : "Show password"}>
              <Icon size={18} aria-hidden="true" />
            </button>
          )}
        </div>
      )}
    </FormField>
  );
}
