import { useState } from "react";
import { Link } from "react-router-dom";
import { useForm, useWatch } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";

import { AddressedEnvelope } from "@/components/auth/AddressedEnvelope";
import { AuthDesk } from "@/components/auth/AuthDesk";
import { EmailField } from "@/components/auth/EmailField";
import { FormError } from "@/components/ui/form-field";
import authService from "@/services/auth.service";

const schema = z.object({
  email: z.string().trim().email("Please enter a valid email address"),
});

const getMessage = (error) => error?.status === 429
  ? "Too many reset requests. Please wait a few minutes and try again."
  : error?.message || "We couldn't process that request. Please try again.";

export default function ForgotPasswordPage() {
  const [sentTo, setSentTo] = useState(null);
  const [failure, setFailure] = useState(null);
  const { register, handleSubmit, control, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { email: "" },
  });
  const typed = useWatch({ control, name: "email" });

  const submit = handleSubmit(async ({ email }) => {
    setFailure(null);
    try {
      await authService.forgotPassword(email);
      setSentTo(email);
    } catch (error) {
      setFailure(getMessage(error));
    }
  });

  if (sentTo) {
    return (
      <AuthDesk
        object={<AddressedEnvelope to={sentTo} stamp="Sent" />}
        title="Check your email"
        lead={<>If an account exists for <b>{sentTo}</b>, we've sent a link to reset the password. The link expires in 1 hour and works once. Check your spam folder if it doesn't arrive.</>}
      >
        <div className="auth-actions"><Link to="/login" className="paper-button">Back to sign in</Link></div>
      </AuthDesk>
    );
  }

  return (
    <AuthDesk
      object={<AddressedEnvelope to={typed.trim() || "you@example.com"} />}
      title="Forgot your password?"
      lead="Enter your email and we'll send you a link to choose a new one."
    >
      <form className="auth-form" onSubmit={submit} noValidate>
        {failure && <FormError>{failure}</FormError>}
        <EmailField error={errors.email} disabled={isSubmitting} {...register("email")} />
        <button type="submit" className="ink-button auth-button" disabled={isSubmitting}>{isSubmitting ? "Sending…" : "Send reset link"}</button>
      </form>
      <p className="auth-switch">Remembered it? <Link to="/login" className="auth-link">Sign in</Link></p>
    </AuthDesk>
  );
}
