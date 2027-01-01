import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useForm, useWatch } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";

import { AuthDesk } from "@/components/auth/AuthDesk";
import { FreshKey } from "@/components/auth/FreshKey";
import { PasswordField } from "@/components/auth/PasswordField";
import { FormError } from "@/components/ui/form-field";
import { KEY_CUTS } from "@/lib/auth/key-blade";
import authService from "@/services/auth.service";

// Same rules as registration (and the backend's passwordSchema).
const schema = z
  .object({
    password: z
      .string()
      .min(8, "Password must be at least 8 characters long")
      .max(128, "Password must be 128 characters or less")
      .refine((value) => value.trim().length > 0, "Password cannot be only spaces"),
    confirmPassword: z.string(),
  })
  .refine((values) => values.password === values.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

const DEAD_LINKS = {
  expired: {
    stamp: "Expired",
    title: "This link has expired",
    lead: "Password reset links are valid for 1 hour. Request a new one and use it within the hour.",
  },
  invalid: {
    stamp: "Not valid",
    title: "This link can't be used",
    lead: "The reset link is invalid or has already been used. Each link works only once. Request a new one if you still need to reset your password.",
  },
};

const getTag = (password, confirmed) => {
  if (password.length < KEY_CUTS) return `${password.length} of ${KEY_CUTS} characters`;
  return password === confirmed ? "Both match. Ready to use" : "Long enough. Now type it again";
};

export default function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const token = searchParams.get("token") || "";
  const [isShown, setIsShown] = useState(false);
  const [linkState, setLinkState] = useState(token ? "ok" : "invalid"); // ok | invalid | expired
  const [failure, setFailure] = useState(null);
  const { register, handleSubmit, control, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { password: "", confirmPassword: "" },
  });
  const [typed, confirmed] = useWatch({ control, name: ["password", "confirmPassword"] });

  const submit = handleSubmit(async ({ password }) => {
    setFailure(null);
    try {
      await authService.resetPassword({ token, password });
      toast.success("Password updated. Please sign in with your new password.");
      navigate("/login", { replace: true });
    } catch (error) {
      if (error?.code === "RESET_TOKEN_EXPIRED" || error?.status === 410) setLinkState("expired");
      else if (error?.code === "RESET_TOKEN_INVALID") setLinkState("invalid");
      else setFailure(error?.message || "We couldn't reset your password. Please try again.");
    }
  });

  const deadLink = DEAD_LINKS[linkState];
  if (deadLink) {
    return (
      <AuthDesk object={<FreshKey tag="Reset link" stamp={deadLink.stamp} />} title={deadLink.title} lead={deadLink.lead}>
        <div className="auth-actions">
          <Link to="/forgot-password" className="ink-button auth-button">Request a new link</Link>
          <Link to="/login" className="paper-button">Back to sign in</Link>
        </div>
      </AuthDesk>
    );
  }

  return (
    <AuthDesk
      object={<FreshKey cuts={typed.length} tag={getTag(typed, confirmed)} />}
      title="Choose a new password"
      lead="This signs you out of every device. You'll sign in again with the new password."
    >
      <form className="auth-form" onSubmit={submit} noValidate>
        {failure && <FormError>{failure}</FormError>}
        <PasswordField
          label="New password"
          error={errors.password}
          isShown={isShown}
          onToggle={() => setIsShown((value) => !value)}
          autoComplete="new-password"
          placeholder="At least 8 characters"
          disabled={isSubmitting}
          {...register("password")}
        />
        <PasswordField
          label="Confirm new password"
          error={errors.confirmPassword}
          isShown={isShown}
          autoComplete="new-password"
          disabled={isSubmitting}
          {...register("confirmPassword")}
        />
        <button type="submit" className="ink-button auth-button" disabled={isSubmitting}>{isSubmitting ? "Saving…" : "Reset password"}</button>
      </form>
    </AuthDesk>
  );
}
