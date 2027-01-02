import assert from "node:assert/strict";
import test from "node:test";

import { buildInvitationHtml, buildPasswordResetHtml, buildVerificationHtml } from "../src/services/email-templates.js";

const url = "https://scrybe.test/go?token=abc&from=email";
const hostile = '<img src=x onerror="alert(1)">';

test("every email carries its link and only inline, table based markup", () => {
  const emails = [
    buildVerificationHtml({ to: "ada@example.test", name: "Ada", url }),
    buildPasswordResetHtml({ name: "Ada", url }),
    buildInvitationHtml({ inviterName: "Ada", workspaceTitle: "Launch", role: "Viewer", inviteLink: url }),
  ];
  for (const html of emails) {
    assert.ok(html.includes('href="https://scrybe.test/go?token=abc&amp;from=email"'));
    assert.ok(html.includes('src="https://scrybe.test/email-logo.png"'), "the logo comes from the same site");
    assert.ok(!/<style|<script|gradient|undefined/.test(html));
  }
});

test("names and titles typed by people are escaped", () => {
  const emails = [
    buildVerificationHtml({ to: hostile, name: hostile, url }),
    buildPasswordResetHtml({ name: hostile, url }),
    buildInvitationHtml({ inviterName: hostile, workspaceTitle: hostile, role: "Contributor", inviteLink: url }),
  ];
  for (const html of emails) {
    assert.ok(!html.includes("<img src=x"));
    assert.ok(html.includes("&lt;img src=x"));
  }
});

test("missing names fall back to plain words", () => {
  assert.ok(buildVerificationHtml({ to: "ada@example.test", url }).includes("Hi there,"));
  assert.ok(buildPasswordResetHtml({ url }).includes("New key for your account"));
  assert.ok(buildInvitationHtml({ workspaceTitle: "Launch", role: "Viewer", inviteLink: url }).includes("Someone invited you"));
});
