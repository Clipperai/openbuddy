// Gemini vision chat. No key lives here — the caller passes it in.
// Free tier: Google AI Studio (aistudio.google.com).

export const GEMINI_MODEL = 'gemini-2.5-flash';
const GEMINI_URL = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`;

// The exact JSON body sent to Gemini: your question + the screenshot.
export function buildRequest(question: string, imageBase64: string) {
  return {
    contents: [
      {
        parts: [
          { text: question },
          { inline_data: { mime_type: 'image/png', data: imageBase64 } },
        ],
      },
    ],
  };
}

// Pull the answer text out of a Gemini response. Throws on a block or an
// unexpected shape, so the UI can show the real error instead of silence.
export function parseAnswer(json: any): string {
  const candidate = json?.candidates?.[0];
  if (!candidate) {
    const msg = json?.error?.message || 'Gemini returned no candidates.';
    throw new Error(msg);
  }
  if (candidate.finishReason === 'SAFETY') {
    throw new Error('Gemini refused to answer this screenshot (safety filter).');
  }
  const text = (candidate.content?.parts || [])
    .map((p: any) => p.text || '')
    .join('')
    .trim();
  if (!text) throw new Error('Gemini returned an empty answer.');
  return text;
}

type FetchFn = (url: string, init: any) => Promise<{ ok: boolean; status: number; json: () => Promise<any> }>;

export type { FetchFn };

// Ask Gemini about a screenshot. `fetchFn` exists only so tests can pass a
// stub server; production callers leave it out and the global fetch is used.
export async function askGemini(
  apiKey: string,
  question: string,
  imageBase64: string,
  fetchFn: FetchFn = fetch as unknown as FetchFn,
): Promise<string> {
  const res = await fetchFn(GEMINI_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
    body: JSON.stringify(buildRequest(question, imageBase64)),
  });
  if (!res.ok) {
    let detail = '';
    try {
      detail = (await res.json())?.error?.message || '';
    } catch {
      // Ignore a non-JSON error body; the status below still explains it.
    }
    throw new Error(`Gemini API error ${res.status}${detail ? ': ' + detail : ''}`);
  }
  return parseAnswer(await res.json());
}
