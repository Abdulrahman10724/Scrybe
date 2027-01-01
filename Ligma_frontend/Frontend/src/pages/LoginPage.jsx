import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { useForm, useWatch } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";

import { AuthDesk } from "@/components/auth/AuthDesk";
import { EmailField } from "@/components/auth/EmailField";
import { LockedFolder } from "@/components/auth/LockedFolder";
import { PasswordField } from "@/components/auth/PasswordField";
import { SlowServerNote } from "@/components/auth/SlowServerNote";
import { FormError } from "@/components/ui/form-field";
import { useSlowFlag } from "@/hooks/useSlowFlag";
import { warmUpBackend } from "@/lib/warmup";
import { loginUser } from "@/redux/authSlice";

const schema = z.object({
  email: z.string().trim().email("Please enter a valid email address"),
  password: z.string().min(1, "Password is required"), // kept as typed, no trimming
});

export default function LoginPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const [isShown, setIsShown] = useState(false);
  const from = location.state?.from
    ? `${location.state.from.pathname}${location.state.from.search || ""}`
    : "/dashboard";
  const { loading, isAuthenticated, error, user } = useSelector((state) => state.auth);
  const isSlow = useSlowFlag(loading, 3000);

  // The server can be asleep: wake it while the form is being filled in.
  useEffect(() => {
    warmUpBackend();
  }, []);

  const { register, handleSubmit, control, formState: { errors, isSubmitSuccessful } } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { email: "", password: "" },
  });
  const email = useWatch({ control, name: "email" });

  useEffect(() => {
    if (!isAuthenticated || !user) return;
    if (user.emailVerified) navigate(from, { replace: true });
    else navigate("/verify-required", { replace: true, state: { email: user.email } });
  }, [isAuthenticated, user, navigate, from]);

  const submit = handleSubmit(async (values) => {
    const result = await dispatch(loginUser(values));
    if (loginUser.fulfilled.match(result)) {
      navigate(from, { replace: true });
    } else if (result.payload?.status === 403) {
      navigate("/verify-required", { replace: true, state: { email: values.email } });
    }
  });

  return (
    <AuthDesk
      object={<LockedFolder email={email} isOpen={loading} />}
      title="Welcome back"
      lead="Sign in to your account to continue."
    >
      <form className="auth-form" onSubmit={submit} noValidate>
        {isSubmitSuccessful && error && <FormError>{error}</FormError>}
        <EmailField error={errors.email} disabled={loading} {...register("email")} />
        <div>
          <PasswordField
            label="Password"
            error={errors.password}
            isShown={isShown}
            onToggle={() => setIsShown((value) => !value)}
            autoComplete="current-password"
            disabled={loading}
            {...register("password")}
          />
          <Link to="/forgot-password" className="auth-link mt-1">Forgot password?</Link>
        </div>
        <button type="submit" className="ink-button auth-button" disabled={loading}>{loading ? "Signing in…" : "Sign in"}</button>
      </form>
      {isSlow && <SlowServerNote />}
      <p className="auth-switch">No account? <Link to="/register" className="auth-link">Create one free</Link></p>
    </AuthDesk>
  );
}
