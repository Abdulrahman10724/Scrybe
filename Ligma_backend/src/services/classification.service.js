import { extractReferences } from "../utils/regex.util.js";
import { classifyWithOpenRouter } from "./ai.service.js";
import logger from "../utils/logger.util.js";
import { getCachedClassification, setCachedClassification } from "./ai-cache.service.js";

const PLACEHOLDERS = [
  "New note",
  "Text block",
  "Double click to edit",
  "Double-click to edit",
  "Click to edit",
  "Untitled",
  "",
];

const parseTitleAndDescription = (text) => {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const title = lines.length ? lines[0] : "";
  const description = lines.length > 1 ? lines.slice(1).join("\n\n") : "";
  return { title, description };
};

const classifyNodeContent = async (rawText, { strict = false } = {}) => {
  // References/emails are detected across the WHOLE text (title + description),
  // so a link anywhere in the node still produces a Reference entry —
  // this is independent of and additive to the title-based category below.
  const { references, emails, cleanedText } = extractReferences(rawText || "");

  // Never log user text: sizes only.
  logger.debug("classification.service: input", {
    length: String(rawText || "").length,
    cleanedLength: String(cleanedText || "").length,
    refs: (references || []).length,
    emails: (emails || []).length,
  });

  const textForPlaceholderCheck = (rawText || "").trim();
  if (!textForPlaceholderCheck || PLACEHOLDERS.includes(textForPlaceholderCheck)) {
    logger.debug("classification.service: skipping placeholder/empty text");
    return { classification: null, references, emails, title: "", description: "" };
  }

  // Title = first line, Description = everything after — the description
  // must NEVER influence which category (Action/Decision/Question/Information) the
  // node lands in; only the title's intent decides the category.
  const { title, description } = parseTitleAndDescription(rawText);

  // Strip any URLs out of the TITLE ONLY before sending to the AI, so the
  // model focuses on the natural-language intent of the title alone.
  const titleForClassification = extractReferences(title || "").cleanedText;

  if (!titleForClassification || titleForClassification.length < 3) {
    // No meaningful title to classify — references/description still returned as-is
    return { classification: null, references, emails, title, description };
  }

  try {
    // Identical titles never hit the API twice (7-day cache).
    const cached = await getCachedClassification(titleForClassification);
    if (cached) {
      logger.debug("classification.service: cache hit", { category: cached });
      return { classification: cached, references, emails, title, description, cached: true };
    }
    const cls = await classifyWithOpenRouter(titleForClassification, { strict });
    await setCachedClassification(titleForClassification, cls);
    logger.debug("classification.service: classified", { category: cls, titleLength: titleForClassification.length });
    return { classification: cls, references, emails, title, description };
  } catch (err) {
    if (strict) {
      throw err;
    }

    logger.warn("classification failed", err?.message || err);
    return { classification: null, references, emails, title, description };
  }
};

export { classifyNodeContent };

export default { classifyNodeContent };