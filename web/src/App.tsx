import { type CSSProperties, useEffect, useState } from "react";
import { getQuestions } from "./api";
import { austin, signFor } from "./austin";
import { Backdrop } from "./components/Backdrop";
import { FinalCard } from "./components/FinalCard";
import { FreeRoam } from "./components/FreeRoam";
import { QuestionCard, type Settled } from "./components/QuestionCard";
import { ResultCard } from "./components/ResultCard";
import { TitleCard } from "./components/TitleCard";
import { playFightSong, setMuted, sfx, startMusic, stopMusic, unlock } from "./sounds";
import { type Question, ROUNDS, TIERS } from "./types";

// question -> moving (the scene plays alone) -> result -> next question ... -> done <-> roam
type Phase = "title" | "question" | "moving" | "result" | "done" | "roam";

/** While developing, open /#300 to see the scenery at 300 points. */
const peek = import.meta.env.DEV ? Number(location.hash.slice(1)) || 0 : 0;
const style = Object.fromEntries(Object.entries(austin.colors).map(([k, v]) => [`--${k}`, v])) as CSSProperties;

const pointsOf = (r: Settled) => (r.status === "accepted" ? r.points : 0);

export function App() {
  const [questions, setQuestions] = useState<Question[]>([]);
  const [failed, setFailed] = useState(false);
  const [phase, setPhase] = useState<Phase>("title");
  const [results, setResults] = useState<Settled[]>([]);
  const [roamAt, setRoamAt] = useState(0);
  const [quiet, setQuiet] = useState(false);

  useEffect(() => {
    getQuestions().then((all) => setQuestions(all.slice(0, ROUNDS)), () => setFailed(true));
    return stopMusic;
  }, []);

  const score = results.reduce((sum, r) => sum + pointsOf(r), 0);
  const latest = results.at(-1);

  function start() {
    unlock();
    sfx.click();
    startMusic();
    setResults([]);
    setPhase("question");
  }
  function settle(result: Settled) {
    setResults((all) => [...all, result]);
    if (result.status === "accepted") return setPhase("moving");
    sfx.miss();
    setPhase("result");
  }
  function arrive() {
    if (latest?.status !== "accepted") return;
    sfx.land(TIERS.indexOf(latest.tier));
    setPhase("result");
  }
  function next() {
    sfx.click();
    if (results.length < questions.length) return setPhase("question");
    playFightSong();
    setPhase("done");
  }
  function roam() {
    sfx.click();
    setRoamAt(score);
    setPhase("roam");
  }
  function toggleSound() {
    setMuted(!quiet);
    setQuiet(!quiet);
  }

  const playing = phase !== "title";

  return (
    <main style={style}>
      <Backdrop
        score={phase === "roam" ? roamAt : playing ? score : peek}
        roaming={phase === "roam"}
        from={phase === "moving" && latest ? score - pointsOf(latest) : null}
        onCross={sfx.cross}
        onArrive={arrive}
      />
      <nav>
        {playing && (
          <>
            <span className="chip">{phase === "roam" ? signFor(roamAt) : austin.distance(score)}</span>
            {phase !== "roam" && (
              <span className="chip pips" role="img" aria-label={`${results.length} of ${questions.length} answered`}>
                {questions.map((q, i) => (
                  <i key={q.id} className={results[i] ? (pointsOf(results[i]) >= 60 ? "great" : pointsOf(results[i]) ? "good" : "none") : ""} />
                ))}
              </span>
            )}
          </>
        )}
        <button className="chip" onClick={toggleSound} aria-pressed={quiet}>
          {quiet ? "Sound off" : "Sound on"}
        </button>
      </nav>
      {failed && <p className="panel">Couldn't load the questions. Refresh to try again.</p>}
      {phase === "title" && !failed && <TitleCard ready={questions.length > 0} onStart={start} />}
      {phase === "question" && <QuestionCard key={results.length} question={questions[results.length]} onSettled={settle} />}
      {phase === "result" && latest && <ResultCard result={latest} last={results.length === questions.length} onNext={next} />}
      {phase === "done" && (
        <FinalCard score={score} rounds={results.map((result, i) => ({ question: questions[i], result }))} onRoam={roam} onAgain={start} />
      )}
      {phase === "roam" && <FreeRoam at={roamAt} onMove={setRoamAt} onBack={() => setPhase("done")} />}
    </main>
  );
}
