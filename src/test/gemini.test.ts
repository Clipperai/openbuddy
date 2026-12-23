import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { askGemini, buildRequest, parseAnswer } from '../gemini';

// The Gemini call, tested against a local stub server — no network, no key.
test('buildRequest packs the question and the PNG for Gemini', () => {
  const body = buildRequest('What is on screen?', 'iVBORw0KGgo=');
  const [textPart, imagePart] = body.contents[0]!.parts as [
    { text: string },
    { inline_data: { mime_type: string; data: string } },
  ];
  assert.equal(textPart.text, 'What is on screen?');
  assert.equal(imagePart.inline_data.mime_type, 'image/png');
  assert.equal(imagePart.inline_data.data, 'iVBORw0KGgo=');
});

test('parseAnswer reads the reply text and rejects an empty one', () => {
  const ok = { candidates: [{ content: { parts: [{ text: 'Hello' }, { text: ' there' }] } }] };
  assert.equal(parseAnswer(ok), 'Hello there');
  assert.throws(() => parseAnswer({ candidates: [] }), /no candidates/);
  assert.throws(
    () => parseAnswer({ candidates: [{ finishReason: 'SAFETY', content: { parts: [] } }] }),
    /safety filter/,
  );
});

test('askGemini posts to the API and returns the answer text', async () => {
  const server = http.createServer((_req, res) => {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(
      JSON.stringify({
        candidates: [{ content: { parts: [{ text: 'That is a settings window.' }] } }],
      }),
    );
  });
  await new Promise<void>((r) => server.listen(0, r));
  const port = (server.address() as any).port;
  // Point the request at the stub by wrapping fetch: the production URL is
  // the default, the test only swaps the transport, never the code path.
  const stubFetch = (async (url: string, init: any) => {
    const res = await fetch(`http://127.0.0.1:${port}/v1beta/models/test:generateContent`, {
      method: init.method,
      headers: init.headers,
      body: init.body,
    });
    return { ok: res.ok, status: res.status, json: () => res.json() };
  }) as any;
  try {
    const answer = await askGemini('fake-key-for-tests-only', 'What is this?', 'iVBORw0KGgo=', stubFetch);
    assert.equal(answer, 'That is a settings window.');
  } finally {
    server.close();
  }
});

test('askGemini surfaces an API error with its status', async () => {
  const server = http.createServer((_req, res) => {
    res.writeHead(400, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: { message: 'API key not valid.' } }));
  });
  await new Promise<void>((r) => server.listen(0, r));
  const port = (server.address() as any).port;
  const stubFetch = (async () => {
    const res = await fetch(`http://127.0.0.1:${port}/x`, { method: 'POST' });
    return { ok: res.ok, status: res.status, json: () => res.json() };
  }) as any;
  try {
    await assert.rejects(
      askGemini('fake-key-for-tests-only', 'What is this?', 'iVBORw0KGgo=', stubFetch),
      /Gemini API error 400: API key not valid/,
    );
  } finally {
    server.close();
  }
});
