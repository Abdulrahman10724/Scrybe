import { useId } from "react";

// A label, its field and the error under it. The field is a function, so it
// gets the id and aria attributes that tie the three together.
export function FormField({ label, error, children }) {
  const id = useId();
  return (
    <div className="grid gap-1.5">
      <label htmlFor={id} className="text-[15px] font-medium">{label}</label>
      {children({ id, "aria-invalid": Boolean(error), "aria-describedby": error ? `${id}-error` : undefined })}
      {error && <p id={`${id}-error`} role="alert" className="text-[14px] text-[color:var(--danger)]">{error.message}</p>}
    </div>
  );
}

export function FormError({ children }) {
  return (
    <p role="alert" className="rounded-[3px] bg-[color:var(--danger-soft)] px-3 py-2.5 text-[15px] text-[color:var(--danger)]">
      {children}
    </p>
  );
}
