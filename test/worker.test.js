import test from 'node:test';

import assert from 'node:assert/strict';

import { readFileSync } from 'node:fs';

import worker from '../src/worker.js';

import { applyChanges, readDocument } from '../src/document.js';

const key = 'a'.repeat(64),
  origin = 'https://poll.example.org';
const env = {
  POLL_REPO: 'example/data',
  POLL_BRANCH: 'private/polls',
  POLL_USERS: JSON.stringify({ [key]: 'Alex' }),
  GITHUB_TOKEN: 'test-only',
};
const src = readFileSync('poll/editor.md', 'utf8'),
  path = '/api/poll/editor.md';
async function call(route, body, headers = {}, bindings = env) {
  const request = new Request(origin + route, {
    method: body ? 'POST' : 'GET',
    headers: {
      Cookie: '__Host-apoto_poll=' + key,
      'X-Poll': '1',
      'Content-Type': 'application/json',
      ...headers,
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  return worker.fetch(request, bindings);
}
function github(t, conflict = 0) {
  let text = src,
    sha = 1,
    writes = 0;
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(options.redirect, 'manual');
    assert.equal(options.headers.Authorization, 'Bearer test-only');
    if (url.includes('/contents/poll?'))
      return Response.json([
        { type: 'dir', name: 'sub.md' },
        { type: 'file', name: 'readme.txt' },
        { type: 'file', name: 'editor.md' },
      ]);
    if (options.method === 'GET') {
      assert.match(url, /poll\/editor\.md\?ref=private%2Fpolls$/);
      return Response.json({
        sha: String(sha),
        type: 'file',
        path: 'poll/editor.md',
        encoding: 'base64',
        size: Buffer.byteLength(text),
        content: Buffer.from(text).toString('base64'),
      });
    }
    assert.equal(url, 'https://api.github.com/repos/example/data/contents/poll/editor.md');
    const body = JSON.parse(options.body);
    writes++;
    assert.equal(body.branch, env.POLL_BRANCH);
    assert.equal(body.sha, String(sha));
    assert.ok(!body.message.includes('Alex'));
    if (writes === 1 && conflict) {
      text = applyChanges(readDocument(text), [{ id: 'diff', rating: 1, comment: 'new' }], 'Jo');
      sha++;
      return Response.json(
        { message: conflict === 422 ? 'invalid field' : 'Update SHA' },
        { status: conflict === 'stale-422' ? 422 : conflict },
      );
    }
    text = Buffer.from(body.content, 'base64').toString();
    sha++;
    return Response.json({ content: { sha: 'ok' } });
  });
  return {
    votes: () => readDocument(text).votes,
    writes: () => writes,
    rename: () => {
      text = text.replace('Branch summaries', 'Edited');
    },
  };
}
async function draft() {
  const { revision, voter } = await (await call(path)).json();
  return {
    revision,
    voter,
    changes: [
      { id: 'diff', rating: 0, comment: 'go', voter: 'Jo', base: { rating: null, comment: '' } },
    ],
  };
}
test('Health reveals no configuration', async () =>
  assert.deepEqual(await (await call('/api/health')).json(), { ok: true }));
for (const users of [
  '',
  'bad',
  '{}',
  '[]',
  JSON.stringify({ [key]: 'Alex', ['b'.repeat(64)]: 'Alex' }),
])
  test('Closed on invalid settings ' + users.length, async () =>
    assert.equal((await call(path, null, {}, { ...env, POLL_USERS: users })).status, 503),
  );
test('No authentication through a forged email or query', async () =>
  assert.equal(
    (
      await call(path + '?k=' + key, null, {
        Cookie: '',
        'Cf-Access-Authenticated-User-Email': 'person@example.org',
      })
    ).status,
    401,
  ));
test('Personal link creates an HTTPS-only session', async () => {
  const r = await call('/api/session', { key });
  assert.equal(r.status, 200);
  const cookie = r.headers.get('Set-Cookie');
  for (const flag of ['Secure', 'HttpOnly', 'SameSite=Strict', 'Path=/'])
    assert.ok(cookie.includes(flag));
  assert.ok(!(await r.text()).includes(key));
});
test('Logout', async () =>
  assert.match((await call('/api/session', { key: null })).headers.get('Set-Cookie'), /Max-Age=0/));
test('Unknown key', async () =>
  assert.equal((await call('/api/session', { key: 'no' })).status, 401));
test('Requires same origin', async () =>
  assert.equal((await call(path, {}, { Origin: 'https://elsewhere.example.org' })).status, 403));
test('Blocks form writes', async () =>
  assert.equal((await call(path, {}, { 'Content-Type': 'text/plain' })).status, 415));
test('List polls on demand', async (t) => {
  github(t);
  assert.deepEqual((await (await call('/api/polls')).json()).files, ['editor.md']);
});
for (const p of ['other/file.md', '..%2fsecret.md', 'a.json', '%2e%2e/README.md'])
  test('Reject route ' + p, async () => assert.equal((await call('/api/poll/' + p)).status, 404));
for (const conflict of [0, 409, 'stale-422'])
  test('Merge, reread and retry ' + conflict, async (t) => {
    const db = github(t, conflict),
      body = await draft();
    const res = await call(path, body);
    assert.equal(res.status, 200);
    assert.equal(db.writes(), conflict ? 2 : 1);
    assert.equal(db.votes().length, conflict ? 2 : 1);
    assert.equal(db.votes().at(-1).voter, 'Alex');
    if (conflict) assert.equal(db.votes()[0].comment, 'new');
    assert.equal((await call(path, body)).status, 200);
    assert.equal(db.writes(), conflict ? 2 : 1);
  });
test('Do not retry unrelated GitHub validation errors', async (t) => {
  const db = github(t, 422);
  assert.equal((await call(path, await draft())).status, 502);
  assert.equal(db.writes(), 1);
});
test('Reject changed source', async (t) => {
  const db = github(t),
    body = await draft();
  db.rename();
  assert.equal((await call(path, body)).status, 409);
  assert.equal(db.writes(), 0);
});
test('Do not overwrite a newer answer from the same participant', async (t) => {
  const db = github(t),
    body = await draft();
  assert.equal((await call(path, body)).status, 200);
  body.changes[0].rating = 1;
  assert.equal((await call(path, body)).status, 409);
  assert.equal(db.writes(), 1);
});
test('A request cannot choose the voter', async (t) => {
  const db = github(t),
    body = await draft();
  body.voter = 'Jo';
  assert.equal((await call(path, body)).status, 409);
  assert.equal(db.writes(), 0);
});
test('Unknown rows cannot be committed', async (t) => {
  const db = github(t),
    body = await draft();
  body.changes[0].id = 'missing';
  assert.equal((await call(path, body)).status, 400);
  assert.equal(db.writes(), 0);
});
