import { Link } from "react-router-dom";
import { motion, useTransform } from "motion/react";

import { CraftKnife } from "@/components/ui/CraftKnife";
import { NOTE_SIZE } from "@/lib/landing/desk";
import { loadLoginPage, loadRegisterPage } from "@/routes/lazyPages";
import { DeskPaper } from "../DeskPaper";

const CUT = [0.08, 0.58];
const OPEN = [0.56, 0.92];

// A sheet over the last scene. Scrolling cuts it in two and the halves slide off.
function CutSheet({ progress }) {
  const knifeX = useTransform(progress, CUT, ["2%", "98%"]);
  const knifeOut = useTransform(progress, [CUT[1], OPEN[1]], ["0vh", "-70vh"]);
  const slit = useTransform(progress, CUT, [0.02, 0.98]);
  const upY = useTransform(progress, OPEN, ["0%", "-112%"]);
  const upTurn = useTransform(progress, OPEN, [0, -5]);
  const downY = useTransform(progress, OPEN, ["0%", "112%"]);
  const downTurn = useTransform(progress, OPEN, [0, 4]);
  const slitFades = useTransform(progress, [CUT[1], CUT[1] + 0.04], [1, 0]);
  const face = (
    <span className="cut-words"><span>Now it's</span><span>your turn</span></span>
  );
  return (
    <div className="cut-sheet" aria-hidden="true">
      <motion.div className="cut-half is-top" style={{ y: upY, rotate: upTurn }}>{face}</motion.div>
      <motion.div className="cut-half is-bottom" style={{ y: downY, rotate: downTurn }}>{face}</motion.div>
      <motion.span className="cut-slit" style={{ scaleX: slit, opacity: slitFades }} />
      <motion.div className="cut-track" style={{ x: knifeX, y: knifeOut }}><CraftKnife className="cut-knife" /></motion.div>
    </div>
  );
}

export function StartStation({ mine, text, progress, hasSheet }) {
  return (
    <>
      <div className="start-note">
        <div className="note-place" data-note-slot="" data-tilt="-3">
          <DeskPaper item={{ ...mine, ...NOTE_SIZE, text, tilt: -3 }} className="companion" />
        </div>
        <span className="next-place" aria-hidden="true" />
      </div>
      <div className="station-copy">
        <h2>The next mat is yours</h2>
        <p className="lead">Bring the people you work with. It takes one note to begin.</p>
        <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
          <Link to="/register" className="big-tab" onPointerEnter={loadRegisterPage} onFocus={loadRegisterPage}>Start your first workspace</Link>
          <Link to="/login" className="mat-link" onPointerEnter={loadLoginPage} onFocus={loadLoginPage}>Sign in</Link>
        </div>
        <p className="small-print">Free to use. No card needed. Invite your team by email.</p>
      </div>
      {hasSheet && <CutSheet progress={progress} />}
    </>
  );
}
