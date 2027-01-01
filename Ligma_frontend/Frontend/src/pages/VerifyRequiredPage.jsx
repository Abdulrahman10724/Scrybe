import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { ArrowLeft, RefreshCw } from "lucide-react";

import { AddressedEnvelope } from "@/components/auth/AddressedEnvelope";
import { AuthDesk } from "@/components/auth/AuthDesk";
import { StepList } from "@/components/auth/StepList";
import { clearAuthState, fetchCurrentUser, logoutUser, resendVerificationEmail } from "@/redux/authSlice";

const COOLDOWN_SECONDS = 30;
const CHECK_EVERY_MS = 5000;
const STEPS = [
  { title: "Email sent", text: "Verification link is on its way.", state: "done" },
  { title: "Open the link", text: "Click the button inside the email.", state: "active" },
  { title: "Access unlocked", text: "You'll be redirected automatically.", state: "pending" },
];

export default function VerifyRequiredPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const { user, isAuthenticated, verificationLoading, verificationMessage } = useSelector((state) => state.auth);
  const [notice, setNotice] = useState("");
  const [cooldown, setCooldown] = useState(0);
  const isVerified = Boolean(user?.emailVerified);
  const email = location.state?.email || user?.email || "your inbox";
  const feedback = notice || verificationMessage;

  // Already verified, maybe in another tab.
  useEffect(() => {
    if (isAuthenticated && isVerified) navigate("/dashboard", { replace: true });
  }, [isAuthenticated, isVerified, navigate]);

  // /auth/me is open to unverified users and does not rotate the refresh token.
  useEffect(() => {
    if (!isAuthenticated || isVerified) return undefined;
    const interval = setInterval(() => dispatch(fetchCurrentUser()), CHECK_EVERY_MS);
    return () => clearInterval(interval);
  }, [dispatch, isAuthenticated, isVerified]);

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const timer = setTimeout(() => setCooldown((seconds) => seconds - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const resend = async () => {
    if (cooldown > 0) return;
    setNotice("");
    const result = await dispatch(resendVerificationEmail());
    if (resendVerificationEmail.fulfilled.match(result)) {
      setNotice("Verification email sent. Please check your inbox.");
      setCooldown(COOLDOWN_SECONDS);
      return;
    }
    setNotice(result.payload?.message || "We couldn't send another verification email. Please try again shortly.");
  };

  // Ends the session on the server too, not only here.
  const goToSignIn = async () => {
    await dispatch(logoutUser());
    dispatch(clearAuthState());
    navigate("/login", { replace: true });
  };

  let resendLabel = "Resend verification email";
  if (verificationLoading) resendLabel = "Sending…";
  else if (cooldown > 0) resendLabel = `Resend in ${cooldown}s`;

  return (
    <AuthDesk
      object={<AddressedEnvelope to={email} stamp="Sent" />}
      title="Check your inbox"
      lead={<>We sent a verification link to <b>{email}</b>. If you can't find it, look in your spam folder.</>}
    >
      <StepList steps={STEPS} />
      <p className="mt-4 text-[15px] text-[color:var(--foreground-secondary)]">Waiting for verification. This page checks automatically.</p>
      {feedback && <p role="status" className="mt-4 rounded-[3px] bg-[color:var(--primary-soft)] px-3 py-2.5 text-[15px]">{feedback}</p>}
      <div className="auth-actions">
        <button type="button" className="ink-button auth-button tabular-nums" onClick={resend} disabled={verificationLoading || cooldown > 0}>
          <RefreshCw size={18} aria-hidden="true" className={verificationLoading ? "animate-spin" : undefined} /> {resendLabel}
        </button>
        <button type="button" className="paper-button" onClick={goToSignIn}><ArrowLeft size={18} aria-hidden="true" /> Back to sign in</button>
      </div>
      <p className="mt-4 text-[15px] text-[color:var(--foreground-secondary)]">If you already verified, just sign in again.</p>
    </AuthDesk>
  );
}
