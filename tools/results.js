import { readFileSync } from 'node:fs';

import { compile, readDocument } from '../src/document.js';

import { markdown } from '../src/core.js';
const args = process.argv.slice(2),
  file = args.find((x) => x !== '--json');
if (!file) throw Error('Usage: npm run -s results -- poll/editor.md [--json]');
const summary = compile(readDocument(readFileSync(file, 'utf8')));
console.log(args.includes('--json') ? JSON.stringify(summary, null, 2) : markdown(summary));
