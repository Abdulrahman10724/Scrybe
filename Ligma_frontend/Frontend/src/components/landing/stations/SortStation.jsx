import { CheckSquare, CircleHelp, GitBranch, Info, Link2 } from "lucide-react";

import { guessType } from "@/lib/landing/guess-type";
import { NOTE_SIZE } from "@/lib/landing/desk";
import { DeskPaper } from "../DeskPaper";

const HOMES = [
  { type: "Action", name: "Tasks", help: "With a person, a date and steps", Icon: CheckSquare },
  { type: "Decision", name: "Decisions", help: "What you agreed, and when", Icon: GitBranch },
  { type: "Question", name: "Questions", help: "Waiting for an answer", Icon: CircleHelp },
  { type: "Reference", name: "References", help: "Every link in one place", Icon: Link2 },
  { type: "Information", name: "Information", help: "Good to know", Icon: Info },
];
const EXAMPLES = ["Call the printer before Monday", "Who signs the contract?", "We'll go with the blue logo", "https://example.com/brief"];
const ARTICLE = { Action: "an", Information: "" };

export function SortStation({ mine, writeMine, text }) {
  const { type, clue } = guessType(text);
  return (
    <>
      <div className="station-copy">
        <h2>Nobody files anything</h2>
        <p className="lead">Scrybe reads every note and puts it where it belongs. Change the words and watch it move.</p>
        <div className="mt-6 flex flex-wrap gap-2">
          {EXAMPLES.map((example) => (
            <button key={example} type="button" className="try-slip" onClick={() => writeMine(example)}>{example}</button>
          ))}
        </div>
        <p className="small-print">This page guesses with a few simple rules. In the app, AI reads the note.</p>
      </div>

      <div className="sort-note">
        <div className="note-place" data-note-slot="" data-tilt="-1.5">
          <DeskPaper item={{ ...mine, ...NOTE_SIZE, text, tilt: -1.5 }} label="Your note" placeholder="Write anything…" onWrite={writeMine} className="companion" />
        </div>
        <p className="verdict" role="status">
          {type && (
            <span key={type} className="masking-tape">
              This is {ARTICLE[type] ?? "a"} {type.toLowerCase()}{clue && type !== "Reference" ? <>, because of “{clue}”</> : ""}
            </span>
          )}
        </p>
      </div>

      <ul className="homes" aria-label="Where notes go">
        {HOMES.map(({ type: home, name, help, Icon }) => (
          <li key={home} className="home-sheet" data-home={home} aria-current={home === type || undefined}>
            <Icon size={20} strokeWidth={1.9} aria-hidden="true" />
            <div className="min-w-0">
              <p className="text-[18px] leading-tight font-semibold">{name}</p>
              <p className="home-text">{home === type ? text : help}</p>
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
