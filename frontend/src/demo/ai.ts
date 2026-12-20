/** Calls the demo's Netlify function (netlify/functions/ai.mjs), which asks Google Gemini's free tier. */

export type AiRequest =
  | { feature: 'posting'; posting: string }
  | { feature: 'fit' | 'resume'; title: string; company: string; posting: string; profile: string };

export interface DemoAi {
  available(): Promise<boolean>;
  /** The model's JSON answer. Throws {@link AiUnavailable} with a message for the visitor. */
  ask(request: AiRequest): Promise<unknown>;
}

export class AiUnavailable extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

const ENDPOINT = '/api/ai';
const EXAMPLE = 'For a saved example, open the Copperhill Civic Tech job.';

let availability: Promise<boolean> | null = null;

export const demoAi: DemoAi = {
  available() {
    availability ??= fetch(ENDPOINT)
      .then((res) => res.json())
      .then((data: { available?: boolean }) => data.available === true)
      .catch(() => false);
    return availability;
  },

  async ask(request) {
    const res = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request),
    }).catch(() => null);
    if (res?.ok) return res.json();
    if (res?.status === 429) {
      const quota = await res.json().then((data: { error?: string }) => data.error === 'quota').catch(() => false);
      throw new AiUnavailable(429, quota
        ? `This demo's free AI limit is used up for now. ${EXAMPLE}`
        : `That's a lot of AI requests at once. Try again in a few minutes. ${EXAMPLE}`);
    }
    throw new AiUnavailable(502, `The AI service did not respond. Please try again. ${EXAMPLE}`);
  },
};
