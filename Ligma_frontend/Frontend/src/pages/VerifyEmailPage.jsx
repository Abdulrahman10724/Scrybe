import { useEffect, useRef } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { ArrowLeft, ArrowRight, RefreshCw } from "lucide-react";

import { AddressedEnvelope } from "@/components/auth/AddressedEnvelope";
import { AuthDesk } from "@/components/auth/AuthDesk";
import { StepList } from "@/components/auth/StepList";
import { clearAuthState, resendVerificationEmail, verifyEmailUser } from "@/redux/authSlice";

const VIEWS = {
  loading: {
    title: "Verifying your email…",
    lead: "Please wait while we confirm your address.",
    object: { stamp: "Checking", tone: "quiet" },
    opened: ["active", "Checking your link…"],
  },
  success: {
    title: "Email verified!",
    lead: "Your account is ready. Let's get your team brainstorming.",
    object: { stamp: "Verified", tone: "good", letter: "Come on in", hasBits: true },
    opened: ["done", "Link confirmed."],
  },
  expired: {
    title: "This link has expired",
    lead: "Request a fresh verification link and we'll send it to your inbox.",
    object: { stamp: "Expired", tone: "bad" },
    opened: ["failed", "Link could not be confirmed."],
  },
  error: {
    title: "This link is no longer usable",
    lead: "The link may have already been used or is invalid. Request a new one to continue.",
    object: { stamp: "Not valid", tone: "bad" },
    opened: ["failed", "Link could not be confirmed."],
  },
};

const getViewName = ({ verificationLoading, verificationState }, token) => {
  if (verificationLoading || (!verificationState && token)) return "loading";
  if (verificationState === "success" || verificationState === "already-verified") return "success";
  return verificationState === "expired" ? "expired" : "error";
};

export default function VerifyEmailPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token") || "";
  const auth = useSelector((state) => state.auth);
  const verifiedTokenRef = useRef(null);

  // A link works once, so each token is sent once.
  useEffect(() => {
    if (!token || verifiedTokenRef.current === token) return;
    verifiedTokenRef.current = token;
    dispatch(verifyEmailUser(token));
  }, [dispatch, token]);

  const resend = async () => {
    const result = await dispatch(resendVerificationEmail());
    if (resendVerificationEmail.fulfilled.match(result)) {
      navigate("/verify-required", { replace: true, state: { email: auth.user?.email } });
    }
  };
  const goToSignIn = () => {
    dispatch(clearAuthState());
    navigate("/login", { replace: true });
  };

  const name = getViewName(auth, token);
  const view = VIEWS[name];
  const isSuccess = name === "success";
  const steps = [
    { title: "Email sent", text: "Verification link delivered.", state: "done" },
    { title: "Link opened", state: view.opened[0], text: view.opened[1] },
    { title: "Access unlocked", text: isSuccess ? "You're ready to go." : "Waiting for verification.", state: isSuccess ? "done" : "pending" },
  ];

  return (
    <AuthDesk
      object={<AddressedEnvelope to={auth.user?.email || "Your email address"} {...view.object} />}
      title={view.title}
      lead={<span role="status">{(name !== "loading" && auth.verificationMessage) || view.lead}</span>}
    >
      <StepList steps={steps} />
      {name !== "loading" && (
        <div className="auth-actions">
          {isSuccess ? (
            <Link to="/dashboard" className="ink-button auth-button">Continue to Scrybe <ArrowRight size={18} aria-hidden="true" /></Link>
          ) : (
            <>
              <button type="button" className="ink-button auth-button" onClick={resend}><RefreshCw size={18} aria-hidden="true" /> Resend verification email</button>
              <button type="button" className="paper-button" onClick={goToSignIn}><ArrowLeft size={18} aria-hidden="true" /> Back to sign in</button>
            </>
          )}
        </div>
      )}
    </AuthDesk>
  );
}
