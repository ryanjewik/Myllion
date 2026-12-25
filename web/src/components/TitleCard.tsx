import { austin } from "../austin";

export function TitleCard({ ready, onStart }: { ready: boolean; onStart: () => void }) {
  return (
    <>
      <h1>{austin.title}</h1>
      <section className="panel start">
        <p>Seven questions, 25 seconds each. {austin.tagline}</p>
        <button className="main" onClick={onStart} disabled={!ready}>
          {ready ? "Start the trip" : "Loading"}
        </button>
      </section>
    </>
  );
}
