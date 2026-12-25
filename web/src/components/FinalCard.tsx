import { useState } from "react";
import { getAnswers } from "../api";
import { austin, placeAt } from "../austin";
import { sfx } from "../sounds";
import type { Answer, Question } from "../types";
import { AnswerList } from "./AnswerList";
import type { Settled } from "./QuestionCard";

interface Props {
  score: number;
  rounds: { question: Question; result: Settled }[];
  onRoam: () => void;
  onAgain: () => void;
}

export function FinalCard({ score, rounds, onRoam, onAgain }: Props) {
  const [open, setOpen] = useState<string | null>(null);
  const [answers, setAnswers] = useState<Record<string, Answer[]> | null>(null);
  const [failed, setFailed] = useState(false);

  function toggle(id: string) {
    sfx.click();
    setOpen(open === id ? null : id);
    if (answers) return;
    setFailed(false);
    getAnswers().then(setAnswers, () => setFailed(true));
  }

  return (
    <section className="panel final">
      <h2>You made it to {placeAt(score)}</h2>
      <p className="total">
        <strong>{score}</strong> points, {austin.distance(score)}
      </p>
      <p className="soft">Open a question to see every answer.</p>
      <ol>
        {rounds.map(({ question: { id, prompt }, result }) => {
          const hers = result.status === "accepted" ? result.answer : null;
          return (
            <li key={id}>
              <button className="row" aria-expanded={open === id} onClick={() => toggle(id)}>
                <span>{prompt.replace(/^Name /, "").replace(/^./, (c) => c.toUpperCase())}</span>
                <b>{hers ?? austin.missed}</b>
                <em>+{result.status === "accepted" ? result.points : 0}</em>
                <i aria-hidden="true" />
              </button>
              {open === id &&
                (answers ? (
                  <AnswerList answers={answers[id]} hers={hers} />
                ) : (
                  <p className="soft">{failed ? "Couldn't load the answers. Close this and try again." : "Loading"}</p>
                ))}
            </li>
          );
        })}
      </ol>
      <div className="actions">
        <button className="main" autoFocus onClick={onRoam}>
          Free roam
        </button>
        <button className="main plain" onClick={onAgain}>
          Go again
        </button>
      </div>
    </section>
  );
}
