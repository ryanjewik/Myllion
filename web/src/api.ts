// Same-origin calls: CloudFront routes /api/* to the Lambda.
import type { Answer, GuessResult, Question } from "./types";

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(path, options);
  if (!res.ok) throw new Error(`${options?.method ?? "GET"} ${path} failed: ${res.status}`);
  return res.json() as Promise<T>;
}

// CloudFront signs requests to the Lambda (origin access control), and for one with a body
// AWS needs the body's SHA-256 from the browser in this header, or it rejects the request.
async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function getQuestions(): Promise<Question[]> {
  return request<Question[]>("/api/questions");
}

/** Everything, by question id. Only asked for once the game is over. */
export async function getAnswers(): Promise<Record<string, Answer[]>> {
  return request<Record<string, Answer[]>>("/api/answers");
}

/** Send "" when time runs out: it scores nothing but returns the rarest answer to show her. */
export async function guess(questionId: string, answer: string): Promise<GuessResult> {
  const body = JSON.stringify({ questionId, answer });
  return request<GuessResult>("/api/guess", {
    method: "POST",
    headers: { "content-type": "application/json", "x-amz-content-sha256": await sha256Hex(body) },
    body,
  });
}
