import SibApiV3Sdk from "sib-api-v3-sdk";

import config from "../config/env.config.js";
import logger from "../utils/logger.util.js";
import { buildInvitationHtml, buildPasswordResetHtml, buildVerificationHtml } from "./email-templates.js";

// Brevo REST API — HTTPS (port 443), no SMTP, no Render port-block issue.
const client = SibApiV3Sdk.ApiClient.instance;
client.authentications["api-key"].apiKey = config.BREVO_API_KEY;

const canUseBrevo = Boolean(config.BREVO_API_KEY && config.GMAIL_USER);

if (!canUseBrevo) {
  logger.error(
    `Brevo NOT configured. BREVO_API_KEY set: ${Boolean(config.BREVO_API_KEY)}, GMAIL_USER set: ${Boolean(config.GMAIL_USER)}`
  );
}
let apiInstance = null;
const getApiInstance = () => {
  if (!canUseBrevo) return null;
  if (!apiInstance) {
    apiInstance = new SibApiV3Sdk.TransactionalEmailsApi();
  }
  return apiInstance;
};

const buildVerificationUrl = (token) => {
  const baseUrl = config.CLIENT_URL.replace(/\/$/, "");
  return `${baseUrl}/verify-email?token=${encodeURIComponent(token)}`;
};

const sendVerificationEmail = async ({ to, name, token }) => {
  const api = getApiInstance();
  if (!api) {
    throw new Error("Brevo is not configured (BREVO_API_KEY / GMAIL_USER missing)");
  }

  const verificationUrl = buildVerificationUrl(token);
  const html = buildVerificationHtml({ to, name, url: verificationUrl });
  const text = `Hi ${name || "there"},\n\nWelcome to Scrybe. Please verify your email address to get started.\n\n${verificationUrl}\n\nThis verification link expires in 24 hours.`;

  try {
    const result = await api.sendTransacEmail({
      sender: { email: config.GMAIL_USER, name: "Scrybe" },
      to: [{ email: to, name: name || undefined }],
      subject: "Verify your Scrybe email",
      htmlContent: html,
      textContent: text,
    });

    logger.info("Verification email sent via Brevo", { id: result?.messageId });
    return { success: true, id: result?.messageId };
  } catch (error) {
    logger.error("Failed to send verification email", {
      message: error?.message,
      status: error?.status,
      body: error?.response?.body || error?.response?.text,
    });
        throw new Error("We couldn't send the verification email right now.");
  }
};

const sendInvitationEmail = async ({ to, inviterName, workspaceTitle, role, inviteLink }) => {
  const api = getApiInstance();
  if (!api) {
    throw new Error("Brevo is not configured (BREVO_API_KEY / GMAIL_USER missing)");
  }

  const html = buildInvitationHtml({ inviterName, workspaceTitle, role, inviteLink });
  const text = `${inviterName || "Someone"} invited you to join "${workspaceTitle}" as a ${role} on Scrybe.\n\nAccept the invitation: ${inviteLink}`;

  try {
    const result = await api.sendTransacEmail({
      sender: { email: config.GMAIL_USER, name: "Scrybe" },
      to: [{ email: to }],
      subject: `${inviterName || "Someone"} invited you to join "${workspaceTitle}" on Scrybe`,
      htmlContent: html,
      textContent: text,
    });
    logger.info("Invitation email sent via Brevo", { id: result?.messageId });
    return { success: true, id: result?.messageId };
  } catch (error) {
    logger.error("Failed to send invitation email", {
      message: error?.message,
      status: error?.status,
      body: error?.response?.body || error?.response?.text,
    });
        throw new Error("We couldn't send the invitation email right now.");
  }
};

const buildPasswordResetUrl = (token) => {
  const baseUrl = config.CLIENT_URL.replace(/\/$/, "");
  return `${baseUrl}/reset-password?token=${encodeURIComponent(token)}`;
};

const buildPasswordResetEmail = ({ name, token }) => {
  const resetUrl = buildPasswordResetUrl(token);
  const html = buildPasswordResetHtml({ name, url: resetUrl });
  const text = `Hi ${name || "there"},\n\nWe received a request to reset your Scrybe password. Choose a new one here:\n\n${resetUrl}\n\nThis link expires in 1 hour and can only be used once. If you didn't ask for this, you can ignore this email.`;
  return { html, text, resetUrl };
};

const sendPasswordResetEmail = async ({ to, name, token }) => {
  const api = getApiInstance();
  if (!api) {
    throw new Error("Brevo is not configured (BREVO_API_KEY / GMAIL_USER missing)");
  }

  const { html, text } = buildPasswordResetEmail({ name, token });

  try {
    const result = await api.sendTransacEmail({
      sender: { email: config.GMAIL_USER, name: "Scrybe" },
      to: [{ email: to, name: name || undefined }],
      subject: "Reset your Scrybe password",
      htmlContent: html,
      textContent: text,
    });

    logger.info("Password reset email sent via Brevo", { id: result?.messageId });
    return { success: true, id: result?.messageId };
  } catch (error) {
    logger.error("Failed to send password reset email", {
      message: error?.message,
      status: error?.status,
      body: error?.response?.body || error?.response?.text,
    });
    throw new Error("We couldn't send the password reset email right now.");
  }
};

export {
  buildVerificationUrl,
  buildPasswordResetUrl,
  buildPasswordResetEmail,
  sendVerificationEmail,
  sendInvitationEmail,
  sendPasswordResetEmail,
};

export default {
  buildVerificationUrl,
  buildPasswordResetUrl,
  sendVerificationEmail,
  sendInvitationEmail,
  sendPasswordResetEmail,
};