import { describe, expect, it } from "vitest";

import {
  addDraftLink, contentToDraft, draftToContent, getNodeLabel, normalizeMessages, serializeNodeReference, splitMentions, splitMessageContent,
} from "../workspace-chat.utils";

const node = (id, text) => ({ id, type: "sticky", data: { text } });

describe("linked notes in a draft", () => {
  it("come back unchanged, in the same place", () => {
    const content = `See ${serializeNodeReference(node("a1", "Book the room"))} before Friday`;
    const draft = contentToDraft(content);
    expect(draft.text).toBe("See [Book the room] before Friday");
    expect(draftToContent(draft.text, draft.links)).toBe(content);
  });
  it("stay apart when two notes say the same", () => {
    const first = addDraftLink({}, "Plan", "[[node:a|Plan]]");
    const second = addDraftLink(first.links, "Plan", "[[node:b|Plan]]");
    expect([first.shown, second.shown]).toEqual(["[Plan]", "[Plan 2]"]);
    expect(draftToContent("[Plan] [Plan 2]", second.links)).toBe("[[node:a|Plan]] [[node:b|Plan]]");
  });
  it("are dropped when their words are deleted", () => {
    const { links } = contentToDraft("[[node:a|Plan]] ok");
    expect(draftToContent("ok", links)).toBe("ok");
  });
  it("have a short, one-line label that can be read back", () => {
    const label = getNodeLabel(node("a", `Line [one]\nline | two ${"x".repeat(200)}`));
    expect(label).toMatch(/^Line one line two x+…$/);
    expect(splitMessageContent(serializeNodeReference(node("a", "A]] b")))[0]).toMatchObject({ type: "node", id: "a", label: "A b" });
  });
  it("keep dollar signs as written", () => {
    const { links, shown } = addDraftLink({}, "$& price", "[[node:a|$& price]]");
    expect(draftToContent(shown, links)).toBe("[[node:a|$& price]]");
  });
});

describe("normalizeMessages", () => {
  it("leaves out deleted messages", () => {
    const kept = normalizeMessages([{ id: "1", content: "hi", deleted: false }, { id: "2", content: "", deleted: true }]);
    expect(kept.map((message) => message.id)).toEqual(["1"]);
  });
  it("accepts a reply without a list", () => {
    expect(normalizeMessages(undefined)).toEqual([]);
  });
});

describe("splitMentions", () => {
  const mentions = (text, names) => splitMentions(text, names).filter((part) => part.mention).map((part) => part.text);
  it("marks the whole name", () => {
    expect(mentions("Hi @Bilal Ahmed, and @Sara", ["Bilal Ahmed"])).toEqual(["@Bilal Ahmed", "@Sara"]);
  });
  it("leaves email addresses alone", () => {
    expect(mentions("write to a@example.test")).toEqual([]);
  });
  it("works for any alphabet and odd names", () => {
    expect(mentions("شکریہ @عائشہ", [])).toEqual(["@عائشہ"]);
    expect(mentions("@A. (QA) hi", ["A. (QA)"])).toEqual(["@A. (QA)"]);
  });
  it("loses no text", () => {
    const text = "a @b c\n@d";
    expect(splitMentions(text).map((part) => part.text).join("")).toBe(text);
  });
});
