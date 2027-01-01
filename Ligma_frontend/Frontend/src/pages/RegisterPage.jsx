import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { useForm, useWatch } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";

import { AuthDesk } from "@/components/auth/AuthDesk";
import { EmailField } from "@/components/auth/EmailField";
import { NameBadge } from "@/components/auth/NameBadge";
import { PasswordField } from "@/components/auth/PasswordField";
import { SlowServerNote } from "@/components/auth/SlowServerNote";
import { FormError, FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { useSlowFlag } from "@/hooks/useSlowFlag";
import { warmUpBackend } from "@/lib/warmup";
import { registerUser } from "@/redux/authSlice";

const schema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters long"),
  email: z.string().trim().email("Please enter a valid email address"),
  password: z.string().min(8, "Password must be at least 8 characters long")
    .refine((value) => value.trim().length > 0, "Password cannot be only spaces"),
});

export default function RegisterPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const [isShown, setIsShown] = useState(false);
  const from = location.state?.from
    ? `${location.state.from.pathname}${location.state.from.search || ""}`
    : null;
  const { loading, isAuthenticated, error } = useSelector((state) => state.auth);
  const isSlow = useSlowFlag(loading, 3000);

  // The server can be asleep: wake it while the form is being filled in.
  useEffect(() => {
    warmUpBackend();
  }, []);

  const { register, handleSubmit, control, formState: { errors, isSubmitSuccessful } } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { name: "", email: "", password: "" },
  });
  const [name, email] = useWatch({ control, name: ["name", "email"] });

  useEffect(() => {
    if (isAuthenticated) navigate(from || "/dashboard", { replace: true });
  }, [isAuthenticated, navigate, from]);

  const submit = handleSubmit(async (values) => {
    const result = await dispatch(registerUser(values));
    if (!registerUser.fulfilled.match(result)) return;
    navigate(from || "/verify-required", { replace: true, state: from ? undefined : { email: values.email } });
  });

  return (
    <AuthDesk
      object={<NameBadge name={name} email={email} />}
      title="Create your account"
      lead="Free to use. Then invite your team, give everyone a role and start drawing."
    >
      <form className="auth-form" onSubmit={submit} noValidate>
        {isSubmitSuccessful && error && <FormError>{error}</FormError>}
        <FormField label="Full name" error={errors.name}>
          {(field) => <Input {...field} autoComplete="name" placeholder="Ayesha Khan" disabled={loading} className="auth-input" {...register("name")} />}
        </FormField>
        <EmailField error={errors.email} disabled={loading} {...register("email")} />
        <PasswordField
          label="Password"
          error={errors.password}
          isShown={isShown}
          onToggle={() => setIsShown((value) => !value)}
          autoComplete="new-password"
          placeholder="At least 8 characters"
          disabled={loading}
          {...register("password")}
        />
        <button type="submit" className="ink-button auth-button" disabled={loading}>{loading ? "Creating account…" : "Create account"}</button>
      </form>
      {isSlow && <SlowServerNote />}
      <p className="auth-switch">Already have an account? <Link to="/login" className="auth-link">Sign in</Link></p>
    </AuthDesk>
  );
}
