import { createInterface } from 'node:readline/promises';

import { Writable } from 'node:stream';

import { randomBytes } from 'node:crypto';

import { writeFileSync, existsSync } from 'node:fs';

import { validName } from '../src/document.js';
async function setup() {
  if (existsSync('.dev.vars'))
    throw Error(
      'Existing .dev.vars preserved. Edit it directly or move it to a safe place before rotating all invitations.',
    );
  let muted = false;
  const output = new Writable({
    write(chunk, _, done) {
      if (!muted) process.stdout.write(chunk);
      done();
    },
  });
  const rl = createInterface({ input: process.stdin, output, terminal: !!process.stdin.isTTY });
  try {
    const ask = async (preset, question) => preset ?? (await rl.question(question)).trim();
    const repo = await ask(process.env.POLL_REPO, 'Data repository (owner/name): ');
    const branch = (await ask(process.env.POLL_BRANCH, 'Branch [main]: ')) || 'main';
    const names = (await ask(process.env.POLL_NAMES, 'Unique aliases, separated by commas: '))
      .split(',')
      .map((x) => x.trim());
    if (!/^[\w.-]+\/[\w.-]+$/.test(repo) || repo.split('/').some((s) => /^\.{1,2}$/.test(s)))
      throw Error('Enter owner/name.');
    if (!/^[\w.-][\w./-]*$/.test(branch) || branch.includes('..')) throw Error('Invalid branch.');
    if (!names.every(validName) || new Set(names.map((x) => x.toLowerCase())).size !== names.length)
      throw Error(
        'Expected distinct names, 1–40 letters, numbers, spaces, dots, hyphens or underscores.',
      );
    const users = JSON.stringify(
      Object.fromEntries(names.map((name) => [randomBytes(32).toString('hex'), name])),
    );
    if (Buffer.byteLength(users) > 4800)
      throw Error('Invite list too long. Use fewer people or shorter aliases.');
    if (!process.env.APOTO_SETUP_TOKEN && !process.stdin.isTTY)
      throw Error('Use an interactive terminal or APOTO_SETUP_TOKEN.');
    if (!process.env.APOTO_SETUP_TOKEN)
      process.stdout.write('Fine-grained GitHub token (hidden): ');
    muted = true;
    const token = await ask(process.env.APOTO_SETUP_TOKEN, '');
    if (!/^[a-zA-Z0-9_]{16,}$/.test(token)) throw Error('Invalid token format.');
    const text = `POLL_REPO=${repo}\nPOLL_BRANCH=${branch}\nPOLL_USERS='${users}'\nGITHUB_TOKEN=${token}\n`;
    writeFileSync('.dev.vars', text, { flag: 'wx', mode: 0o600 });
    console.log(
      '\nCreated private .dev.vars. Use npm run dev or npm run deploy, then npm run links -- <origin>.',
    );
  } finally {
    rl.close();
  }
}
setup().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
