import { austin } from "../austin";
import type { Settled } from "./QuestionCard";

interface Props {
  result: Settled;
  last: boolean;
  onNext: () => void;
}

export function ResultCard({ result, last, onNext }: Props) {
  const hit = result.status === "accepted" ? result : null;
  return (
    <section className={`panel result ${hit?.tier ?? "missed"}`} aria-live="polite">
      <div className="landed">
        <h2>{hit ? austin.tiers[hit.tier] : austin.missed}</h2>
        <strong>+{hit?.points ?? 0}</strong>
      </div>
      <p>{hit ? hit.answer : "Time ran out on that one."}</p>
      {hit?.correctedFrom && <p className="soft">Fixed your spelling of "{hit.correctedFrom}".</p>}
      {hit?.note && <p className="note">{hit.note}</p>}
      {hit?.tier !== "one" && result.rarest && <p className="soft">The rarest answer was {result.rarest}.</p>}
      <button className="main" autoFocus onClick={onNext}>
        {last ? "See the whole trip" : "Next question"}
      </button>
    </section>
  );
}
