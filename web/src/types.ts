// Most common first: a later tier is a rarer answer.
export const TIERS = ["common", "clever", "uncommon", "rare", "deep", "one"] as const;
export type Tier = (typeof TIERS)[number];
// Same numbers as api/lib/questions.py.
export const POINTS: Record<Tier, number> = { common: 10, clever: 15, uncommon: 30, rare: 60, deep: 85, one: 100 };
export const ROUNDS = 7;
export const MAX_SCORE = ROUNDS * POINTS.one;

/** What GET /api/questions returns: prompts only, never the answers. */
export interface Question {
  id: string;
  prompt: string;
}

/** What GET /api/answers returns for each question id. */
export interface Answer {
  text: string;
  tier: Tier;
  aliases: string[];
}

/** What POST /api/guess returns. */
export type GuessResult =
  | {
      status: "accepted";
      /** Spelled as in questions.json, whatever she typed. */
      answer: string;
      tier: Tier;
      points: number;
      /** Optional personal message attached to that answer. */
      note: string | null;
      rarest: string;
      /** What she typed, if a typo was fixed for her. */
      correctedFrom: string | null;
    }
  /** Close to a real answer. She has to confirm it. */
  | { status: "suggestion"; answer: string }
  /** Not on the list. Only an empty guess (time ran out) also gets the rarest answer. */
  | { status: "rejected"; rarest: string | null };
