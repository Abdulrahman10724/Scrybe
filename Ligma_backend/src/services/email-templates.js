// Email clients ignore most modern CSS: tables, inline styles and solid colours only.
const INK = "#14211E";
const MAT = "#0E4F45";
const PAPER = "#FBF8EC";
const NOTE = "#FFD84A";
const QUIET = "#4A5A55";
const FONT = "'Familjen Grotesk','Segoe UI',Helvetica,Arial,sans-serif";

const ROLE_RIGHTS = {
  Contributor: "You can add and edit notes, tasks and messages.",
  Viewer: "You can look at everything, without changing it.",
};

const escapeHtml = (value) =>
  String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

// The striped edge of an airmail envelope.
const airmailEdge = () => {
  const stripes = ["#B8311B", PAPER, "#2F6E9E", PAPER];
  const cells = Array.from({ length: 24 }, (_, i) =>
    `<td height="9" bgcolor="${stripes[i % 4]}" style="height:9px;font-size:0;line-height:0;background-color:${stripes[i % 4]};">&nbsp;</td>`);
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="table-layout:fixed;"><tr>${cells.join("")}</tr></table>`;
};

const postage = (label) => `
  <table role="presentation" cellpadding="0" cellspacing="0" align="right"><tr>
    <td valign="bottom" width="82" height="76" bgcolor="${MAT}" style="width:82px;height:76px;padding:8px 9px;border:3px dotted ${PAPER};background-color:${MAT};color:#FFFFFF;font-size:13px;font-weight:700;line-height:1.2;">${label}</td>
  </tr></table>`;

const layout = ({ title, preview, object, heading, intro, buttonLabel, url, note, footer }) => `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="color-scheme" content="light only" />
  <title>${title}</title>
</head>
<body style="margin:0;padding:0;background-color:${MAT};font-family:${FONT};color:${INK};">
  <div style="display:none;max-height:0;overflow:hidden;">${preview}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="${MAT}" style="background-color:${MAT};">
    <tr><td align="center" style="padding:0 12px 36px;">
      <table role="presentation" width="560" cellpadding="0" cellspacing="0" style="width:100%;max-width:560px;table-layout:fixed;">
        <tr><td style="padding:0 0 26px;">
          <table role="presentation" cellpadding="0" cellspacing="0"><tr>
            <td bgcolor="${NOTE}" style="padding:20px 18px 12px;border-radius:0 0 4px 4px;background-color:${NOTE};color:${INK};font-size:20px;font-weight:700;line-height:1;">scrybe</td>
          </tr></table>
        </td></tr>
        <tr><td bgcolor="${PAPER}" style="background-color:${PAPER};">
          ${airmailEdge()}
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="table-layout:fixed;word-wrap:break-word;overflow-wrap:break-word;">
            <tr><td style="padding:26px 28px 0;">${object}</td></tr>
            <tr><td style="padding:26px 28px 0;">
              <h1 style="margin:0 0 10px;font-size:28px;font-weight:700;line-height:1.15;letter-spacing:-0.5px;color:${INK};">${heading}</h1>
              <p style="margin:0;font-size:16px;line-height:1.55;color:${INK};">${intro}</p>
            </td></tr>
            <tr><td style="padding:24px 28px 0;">
              <table role="presentation" cellpadding="0" cellspacing="0"><tr>
                <td bgcolor="${MAT}" style="border-radius:4px;background-color:${MAT};">
                  <a href="${url}" target="_blank" style="display:inline-block;padding:15px 26px;color:#FFFFFF;font-size:16px;font-weight:700;line-height:1.2;text-decoration:none;">${buttonLabel}</a>
                </td>
              </tr></table>
              <p style="margin:14px 0 0;font-size:14px;line-height:1.5;color:${QUIET};">${note}</p>
            </td></tr>
            <tr><td style="padding:22px 28px 28px;">
              <p style="margin:0;padding-top:16px;border-top:1px solid #D9D3BC;font-size:13px;line-height:1.55;color:${QUIET};">Button not working? Open this link:<br /><a href="${url}" style="color:${MAT};word-break:break-all;">${url}</a></p>
            </td></tr>
          </table>
          ${airmailEdge()}
        </td></tr>
        <tr><td style="padding:22px 4px 0;font-size:13px;line-height:1.6;color:#D3E5DD;">${footer}<br />Scrybe &copy; ${new Date().getFullYear()}</td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;

// An addressed envelope.
const buildVerificationHtml = ({ to, name, url }) => layout({
  title: "Verify your email",
  preview: "One click and your account is ready.",
  object: `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="table-layout:fixed;"><tr>
    <td valign="bottom" style="padding-right:16px;font-size:15px;line-height:1.4;color:${QUIET};">To
      <div style="padding:2px 0 6px;border-bottom:2px solid #A9AFA4;font-size:18px;font-weight:700;color:${INK};word-break:break-word;">${escapeHtml(name || "You")}</div>
      <div style="padding:7px 0 6px;border-bottom:2px solid #A9AFA4;font-size:15px;color:${INK};word-break:break-all;">${escapeHtml(to)}</div>
    </td>
    <td valign="top" width="106" style="width:106px;">${postage("Scrybe")}</td>
  </tr></table>`,
  heading: "Is this your email?",
  intro: `Hi ${escapeHtml(name || "there")}, confirm this address and your Scrybe account is ready to use.`,
  buttonLabel: "Verify my email",
  url: escapeHtml(url),
  note: "This link works for 24 hours.",
  footer: "Didn't create a Scrybe account? You can ignore this email.",
});

// A tag for a fresh key.
const buildPasswordResetHtml = ({ name, url }) => layout({
  title: "Reset your password",
  preview: "Choose a new password. The link works once, for 1 hour.",
  object: `<table role="presentation" cellpadding="0" cellspacing="0"><tr>
    <td bgcolor="${NOTE}" width="44" align="center" style="width:44px;border-radius:22px 0 0 22px;background-color:${NOTE};">
      <div style="width:14px;height:14px;margin:0 auto;border:3px solid ${INK};border-radius:50%;background-color:${PAPER};font-size:0;line-height:0;">&nbsp;</div>
    </td>
    <td bgcolor="${NOTE}" style="padding:16px 26px 16px 4px;border-radius:0 4px 4px 0;background-color:${NOTE};color:${INK};font-size:18px;font-weight:700;line-height:1.3;">New key for ${escapeHtml(name || "your account")}<div style="font-size:14px;font-weight:400;">Works once, for 1 hour</div></td>
  </tr></table>`,
  heading: "Choose a new password",
  intro: `Hi ${escapeHtml(name || "there")}, somebody asked to reset the password of your Scrybe account. Setting a new one signs you out on every device.`,
  buttonLabel: "Choose a new password",
  url: escapeHtml(url),
  note: "This link works once and expires in 1 hour.",
  footer: "Didn't ask for this? You can ignore this email. Your password stays the same.",
});

// The workspace as a note, the role as the stamp.
const buildInvitationHtml = ({ inviterName, workspaceTitle, role, inviteLink }) => layout({
  title: "You're invited to Scrybe",
  preview: `${escapeHtml(inviterName || "Someone")} saved you a place in ${escapeHtml(workspaceTitle)}.`,
  object: `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="table-layout:fixed;"><tr>
    <td valign="top" style="padding-right:16px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
        <td bgcolor="${NOTE}" valign="top" height="62" style="height:62px;padding:14px 16px;border-bottom:3px solid #D9B52E;background-color:${NOTE};color:${INK};font-size:20px;font-weight:700;line-height:1.3;word-break:break-word;">${escapeHtml(workspaceTitle)}</td>
      </tr></table>
    </td>
    <td valign="top" width="106" style="width:106px;">${postage(escapeHtml(role))}</td>
  </tr></table>`,
  heading: `${escapeHtml(inviterName || "Someone")} invited you`,
  intro: `Join <strong>${escapeHtml(workspaceTitle)}</strong> as a ${escapeHtml(role)}. ${ROLE_RIGHTS[role] ?? ""}`,
  buttonLabel: "Open the invitation",
  url: escapeHtml(inviteLink),
  note: "You can accept or decline on the next page.",
  footer: "Weren't expecting this? You can ignore this email.",
});

export { buildVerificationHtml, buildPasswordResetHtml, buildInvitationHtml };
