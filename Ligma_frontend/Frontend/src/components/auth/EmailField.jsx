import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";

export function EmailField({ error, ...inputProps }) {
  return (
    <FormField label="Email address" error={error}>
      {(field) => <Input {...field} {...inputProps} type="email" autoComplete="email" placeholder="you@example.com" className="auth-input" />}
    </FormField>
  );
}
