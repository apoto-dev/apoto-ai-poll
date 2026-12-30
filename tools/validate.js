import { readFileSync, readdirSync } from 'node:fs';

import { basename } from 'node:path';

import { readDocument, fileName } from '../src/document.js';
const requested = process.argv.slice(2);
const files = requested.length
  ? requested
  : readdirSync('poll')
      .filter((x) => x.endsWith('.md'))
      .map((x) => 'poll/' + x);
if (!files.length) throw Error('No polls found');
for (const file of files) {
  try {
    if (!fileName.test(basename(file))) throw Error('Use a lowercase slug with .md');
    const raw = readFileSync(file);
    if (raw.length > 950000) throw Error('File exceeds 950000 bytes');
    const { ideas, votes } = readDocument(new TextDecoder('utf-8', { fatal: true }).decode(raw));
    console.log(`${file} · ${ideas.length} ideas · ${votes.length} responses`);
  } catch (e) {
    console.error(`${file} · ${e.message}`);
    process.exitCode = 1;
  }
}
