import { useEffect, useRef, useState } from "react";
import { austin } from "../austin";
import { type Answer, POINTS, TIERS } from "../types";

/** "Phở" -> "pho", so searching doesn't need accents or punctuation. */
const plain = (text: string) =>
  text
    .toLowerCase()
    .normalize("NFD")
    .replace(/đ/g, "d")
    .replace(/[^\p{L}\p{N} ]/gu, "");

interface Props {
  answers: Answer[];
  /** The answer she gave, if it counted. */
  hers: string | null;
}

/** Every answer to one question, rarest first, with a search box. */
export function AnswerList({ answers, hers }: Props) {
  const [search, setSearch] = useState("");
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    box.current?.parentElement?.scrollIntoView({ block: "nearest" });
  }, []);
  const want = plain(search).trim();
  const found = answers.filter((a) => [a.text, ...a.aliases].some((text) => plain(text).includes(want)));

  return (
    <div className="answers" ref={box}>
      <input
        type="search"
        aria-label="Search the answers"
        placeholder={`Search ${answers.length} answers`}
        autoComplete="off"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />
      <div className="scroll" tabIndex={0} role="region" aria-label="Answers">
        {[...TIERS].reverse().map((tier) => {
          const group = found.filter((a) => a.tier === tier);
          return (
            group.length > 0 && (
              <section key={tier}>
                <h3>
                  {austin.tiers[tier]} <b>+{POINTS[tier]}</b>
                </h3>
                <ul>
                  {group.map((a) => (
                    <li key={a.text} className={a.text === hers ? "hers" : ""}>
                      {a.text}
                      {a.text === hers && <em>Your answer</em>}
                    </li>
                  ))}
                </ul>
              </section>
            )
          );
        })}
        {found.length === 0 && <p>"{search.trim()}" isn't on the list.</p>}
      </div>
    </div>
  );
}
