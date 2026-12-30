import { fileName, readDocument, applyChanges, validName } from './document.js';

import { decodeGithubContent, encodeGithubContent } from './encoding.js';

class Problem extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
function requireThat(ok, status, message) {
  if (!ok) throw new Problem(status, message);
}
const safeHeaders = {
  'Cache-Control': 'private, no-store',
  'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
};
function json(value, status = 200, extra = {}) {
  return Response.json(value, { status, headers: { ...safeHeaders, ...extra } });
}
const utf8 = new TextEncoder();
async function input(request) {
  requireThat(
    request.headers.get('Content-Type')?.split(';')[0] === 'application/json' &&
      request.headers.get('X-Poll') === '1',
    415,
    'Use the poll client.',
  );
  const origin = request.headers.get('Origin');
  requireThat(!origin || origin === new URL(request.url).origin, 403, 'Wrong origin.');
  const reader = request.body?.getReader();
  requireThat(reader, 400, 'Empty request.');
  let size = 0,
    text = '';
  const decoder = new TextDecoder();
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    requireThat(size <= 950000, 413, 'Reduce the size of your changes.');
    text += decoder.decode(value, { stream: true });
  }
  try {
    return JSON.parse(text + decoder.decode());
  } catch {
    throw new Problem(400, 'Invalid JSON.');
  }
}
function config(env) {
  let users;
  try {
    users = JSON.parse(env.POLL_USERS);
  } catch {}
  const ok =
    users &&
    typeof users === 'object' &&
    !Array.isArray(users) &&
    Object.keys(users).length > 0 &&
    Object.entries(users).every(([k, n]) => /^[a-f0-9]{64}$/.test(k) && validName(n));
  requireThat(
    ok &&
      new Set(Object.values(users)).size === Object.keys(users).length &&
      env.GITHUB_TOKEN &&
      /^[\w.-]+\/[\w.-]+$/.test(env.POLL_REPO || '') &&
      !env.POLL_REPO.split('/').some((x) => /^\.{1,2}$/.test(x)) &&
      env.POLL_BRANCH,
    503,
    'Configure the Worker secrets first.',
  );
  return users;
}
function identity(users, key) {
  const name = typeof key === 'string' && Object.hasOwn(users, key) && users[key];
  requireThat(name, 401, 'Open a valid personal invitation.');
  return name;
}
async function github(env, file = '', update) {
  const suffix = file ? '/' + file : '';
  const ref = update ? '' : `?ref=${encodeURIComponent(env.POLL_BRANCH)}`;
  const res = await fetch(
    `https://api.github.com/repos/${env.POLL_REPO}/contents/poll${suffix}${ref}`,
    {
      method: update ? 'PUT' : 'GET',
      redirect: 'manual',
      cache: 'no-store',
      headers: {
        Authorization: `Bearer ${env.GITHUB_TOKEN}`,
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        'User-Agent': 'apoto-ai-poll',
        'Content-Type': 'application/json',
      },
      body: update ? JSON.stringify(update) : undefined,
    },
  );
  const data = await res.json().catch(() => null);
  if (
    update &&
    (res.status === 409 || (res.status === 422 && /\bsha\b/i.test(data?.message || '')))
  )
    return null;
  requireThat(
    res.ok && data,
    502,
    `GitHub ${res.status}. Check repository, branch, access and file size.`,
  );
  return data;
}
async function read(env, file) {
  const data = await github(env, file);
  requireThat(
    data.type === 'file' &&
      data.path === 'poll/' + file &&
      data.encoding === 'base64' &&
      data.size <= 950000 &&
      data.sha,
    422,
    'Expected a small Markdown file.',
  );
  try {
    const text = decodeGithubContent(data.content),
      doc = readDocument(text);
    const revision = btoa(
      String.fromCharCode(
        ...new Uint8Array(await crypto.subtle.digest('SHA-256', utf8.encode(doc.before.trimEnd()))),
      ),
    );
    return { text, doc, revision, sha: data.sha };
  } catch {
    throw new Problem(
      422,
      'Invalid Markdown or vote block. Run npm run validate on the data checkout.',
    );
  }
}
function snapshot(doc, voter, revision) {
  return { source: doc.before, votes: doc.votes, voter, revision };
}
const same = (v, x) => v.rating === x?.rating && v.comment === x?.comment;
async function save(env, file, body, voter) {
  requireThat(
    body?.voter === voter && Array.isArray(body.changes),
    409,
    'Session changed. Reload the page.',
  );
  for (let attempt = 0; attempt < 4; attempt++) {
    if (attempt) await new Promise((r) => setTimeout(r, 100 * 2 ** attempt + Math.random() * 100));
    const { doc, text, revision, sha } = await read(env, file);
    requireThat(body.revision === revision, 409, 'Proposals changed. Reload to review them.');
    let value;
    try {
      value = applyChanges(doc, body.changes, voter);
    } catch {
      throw new Problem(400, 'Invalid ID, rating or comment.');
    }
    // Retrying a stale SHA must also preserve newer edits by this voter in a second tab.
    for (const delta of body.changes) {
      const current = doc.votes.find((v) => v.voter === voter && v.id === delta.id) ?? {
        rating: null,
        comment: '',
      };
      requireThat(
        same(current, delta.base) || same(current, delta),
        409,
        'Your vote changed in another tab. Reload before editing.',
      );
    }
    requireThat(
      utf8.encode(value).length <= 950000,
      413,
      'Poll full. Archive this file and start a new poll.',
    );
    const updated = readDocument(value);
    if (text === value || (!doc.votes.length && !updated.votes.length))
      return snapshot(doc, voter, revision);
    const commit = await github(env, file, {
      message: `Update votes for ${file} [skip ci]`,
      branch: env.POLL_BRANCH,
      sha,
      content: encodeGithubContent(value),
    });
    if (commit) return snapshot(updated, voter, revision);
  }
  throw new Problem(409, 'Concurrent saves. Try again.');
}
async function handle(request, env) {
  const url = new URL(request.url),
    path = url.pathname,
    method = request.method;
  if (path === '/api/health' && method === 'GET') return json({ ok: true });
  if (path === '/') {
    requireThat(method === 'GET' || method === 'HEAD', 405, 'Use GET.');
    const asset = await env.ASSETS.fetch(request);
    const response = new Response(asset.body, asset);
    for (const [k, v] of Object.entries(safeHeaders)) response.headers.set(k, v);
    response.headers.set('Content-Security-Policy', "frame-ancestors 'none'");
    return response;
  }
  const local =
    ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) && url.protocol === 'http:';
  requireThat(local || url.protocol === 'https:', 403, 'HTTPS required.');
  const cookie = local ? 'poll_local' : '__Host-apoto_poll';
  const users = config(env);
  if (path === '/api/session' && method === 'POST') {
    const { key } = (await input(request)) ?? {};
    if (key !== null) identity(users, key);
    return json({ ok: true }, 200, {
      'Set-Cookie': `${cookie}=${key ?? ''}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${key ? 604800 : 0}${local ? '' : '; Secure'}`,
    });
  }
  const key = request.headers
    .get('Cookie')
    ?.split(';')
    .map((s) => s.trim())
    .find((s) => s.startsWith(cookie + '='))
    ?.slice(cookie.length + 1);
  const voter = identity(users, key);
  if (path === '/api/polls' && method === 'GET') {
    const entries = await github(env);
    requireThat(Array.isArray(entries), 422, 'Missing poll directory.');
    return json({
      voter,
      files: entries
        .filter((e) => e.type === 'file' && fileName.test(e.name))
        .map((e) => e.name)
        .sort(),
    });
  }
  const file = path.slice('/api/poll/'.length);
  requireThat(path.startsWith('/api/poll/') && fileName.test(file), 404, 'Poll not found.');
  if (method === 'GET') {
    const { doc, revision } = await read(env, file);
    return json(snapshot(doc, voter, revision));
  }
  if (method === 'POST') return json(await save(env, file, await input(request), voter));
  throw new Problem(405, 'Use GET or POST.');
}
const worker = {
  async fetch(request, env) {
    try {
      return await handle(request, env);
    } catch (e) {
      return e instanceof Problem
        ? json({ error: e.message }, e.status)
        : json({ error: 'Request failed. Check the Worker configuration.' }, 502);
    }
  },
};

export default worker;
