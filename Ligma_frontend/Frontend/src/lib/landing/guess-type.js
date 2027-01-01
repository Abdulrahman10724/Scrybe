// The landing page has no account to ask the AI with, so a few plain rules
// stand in for it. In the app the model reads the whole note.
const LINK = /(https?:\/\/|www\.)\S+/i;
const QUESTION_START = /^(who|what|which|why|how|when|where|should|shall|can|could|do|does|did|is|are|will|would)\b/i;
const DECISION = /\b(decided|agreed|we(?:'ll| will) (?:go|use|keep|stick)|we(?:'re| are) going with|go(?:ing)? with|let's (?:go with|use)|final(?:ly)? (?:choice|answer))\b/i;
const ACTION_START = /^(please )?(add|ask|book|build|buy|call|change|check|clean|create|delete|deploy|design|draft|email|find|finish|fix|get|hire|invite|launch|make|move|order|pay|plan|post|prepare|publish|redesign|remove|rename|reply|review|schedule|send|set up|share|ship|start|test|update|upload|write)\b/i;
const ACTION_WORDS = /\b(need to|needs to|have to|has to|must|to-?do|remember to|don't forget|deadline|by (?:today|tonight|tomorrow|monday|tuesday|wednesday|thursday|friday|saturday|sunday))\b/i;

const RULES = [
  { type: "Reference", test: LINK },
  { type: "Question", test: /\?\s*$/ },
  { type: "Decision", test: DECISION },
  { type: "Question", test: QUESTION_START },
  { type: "Action", test: ACTION_START },
  { type: "Action", test: ACTION_WORDS },
];

// The type of a note, and the words that gave it away.
export function guessType(text) {
  const note = String(text ?? "").trim();
  if (!note) return { type: null, clue: "" };
  for (const { type, test } of RULES) {
    const match = test.exec(note);
    if (match) return { type, clue: match[0].trim() };
  }
  return { type: "Information", clue: "" };
}
