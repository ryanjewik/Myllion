import { type FormEvent, useEffect, useRef, useState } from "react";
import { guess } from "../api";
import { sfx } from "../sounds";
import type { GuessResult, Question } from "../types";

const SECONDS = 25;
export type Settled = Exclude<GuessResult, { status: "suggestion" }>;

interface Props {
  question: Question;
  onSettled: (result: Settled) => void;
}

export function QuestionCard({ question, onSettled }: Props) {
  const [text, setText] = useState("");
  const [left, setLeft] = useState(SECONDS);
  const [message, setMessage] = useState("");
  const [shakes, setShakes] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const deadline = useRef(0);
  const busy = useRef(false);
  const typed = useRef("");
  typed.current = text;

  useEffect(() => {
    input.current?.focus();
    deadline.current = Date.now() + SECONDS * 1000;
    let last = SECONDS;
    const timer = setInterval(() => {
      const now = Math.max(0, Math.ceil((deadline.current - Date.now()) / 1000));
      if (now !== last && now <= 5 && now > 0) sfx.tick();
      last = now;
      setLeft(now);
      if (now === 0 && !busy.current) {
        clearInterval(timer);
        void timeUp();
      }
    }, 100);
    return () => clearInterval(timer);
  }, []);

  async function timeUp() {
    busy.current = true;
    try {
      // Whatever is in the box still counts, including a near miss.
      let result = await guess(question.id, typed.current);
      if (result.status === "suggestion") result = await guess(question.id, result.answer);
      if (result.status !== "accepted") result = await guess(question.id, "");
      if (result.status !== "suggestion") onSettled(result);
    } catch {
      onSettled({ status: "rejected", rarest: null });
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy.current) return;
    if (!text.trim()) return setMessage("Type an answer first.");
    busy.current = true;
    try {
      const result = await guess(question.id, text);
      if (result.status === "accepted") return onSettled(result);
      if (result.status === "suggestion") {
        sfx.suggest();
        setText(result.answer);
        setMessage(`Did you mean ${result.answer}? Press Go to use it.`);
      } else {
        sfx.reject();
        setShakes((n) => n + 1);
        setMessage(`${text.trim()} isn't on the list. Try another!`);
        input.current?.select();
      }
    } catch {
      setMessage("Couldn't check that. Try again.");
    }
    busy.current = false;
  }

  return (
    <section className="panel question">
      <h2>{question.prompt}</h2>
      <form onSubmit={submit} key={shakes} className={shakes ? "shake" : ""}>
        <input
          ref={input}
          id="answer"
          autoFocus
          aria-label="Your answer"
          aria-describedby="message"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          maxLength={80}
          placeholder="Something rare..."
          value={text}
          onChange={(e) => {
            sfx.key();
            setText(e.target.value);
            setMessage("");
          }}
        />
        <button className="main">Go</button>
      </form>
      <p id="message" aria-live="polite">
        {message || "Wrong guesses only cost you time."}
      </p>
      <div className={left <= 5 ? "fuse hot" : "fuse"}>
        <i style={{ animationDuration: `${SECONDS}s` }} />
        <b>{left}</b>
      </div>
    </section>
  );
}
