import test from 'node:test';

import assert from 'node:assert/strict';

import { readFileSync } from 'node:fs';

import { readDocument, applyChanges, compile, fileName } from '../src/document.js';

import { parseTable, cell, uncell, tally, markdown } from '../src/core.js';

import { decodeGithubContent, encodeGithubContent } from '../src/encoding.js';

const src = readFileSync('poll/editor.md', 'utf8'),
  sample = readDocument(src);
const change = (rating = 0, comment = '', id = 'diff') => ({ rating, comment, id });
const write = (text, name, ...rows) => applyChanges(readDocument(text), rows, name);
for (const s of ['Привет 🚀', '💻'.repeat(17000), src])
  test('GitHub content roundtrip ' + s.length, () =>
    assert.equal(decodeGithubContent(encodeGithubContent(s).replace(/(.{12})/g, '$1\n')), s),
  );
for (const [i, s] of ['a | b', 'C:\\temp\\file', 'строка\nвторая', '| \\ \n конец'].entries())
  test('Markdown escaping ' + i, () => assert.equal(uncell(cell(s)), s));
for (const x of [
  '../test.md',
  'test.txt',
  '.hidden.md',
  'abc/def.md',
  'a.md/..',
  'a.md?ref=dev',
  'A.md',
  'test%2emd',
  'e.md#x',
])
  test('Reject file ' + x, () => assert.equal(fileName.test(x), false));
test('Bilingual tables, stable IDs and reordered columns', () => {
  const text = '| Описание | ID | Идея |\r\n|:---|---|---:|\r\n| A \\| B | q3 | Название |';
  assert.equal(parseTable(text)[0].desc, 'A | B');
  assert.equal(parseTable(src + '\n' + text).length, 6);
  assert.equal(parseTable(src.replace('Branch summaries', 'Summary'))[0].id, 'diff');
});
test('Ignore fenced examples', () => assert.throws(() => parseTable('```md\n' + src + '\n```')));
for (const [i, x] of [
  '',
  'not markdown',
  src.replace('diff', 'LOCAL'),
  src.replace('diff', ''),
  src.replace('diff', 'a/b'),
  src.replace('| ID |', '| X |'),
  src.replace('Branch summaries', ''),
  src.replace('---', '--'),
  src.repeat(30),
  src + ' '.repeat(100000),
].entries())
  test('Reject invalid input ' + i, () => assert.throws(() => parseTable(x)));
for (const [i, c] of [
  'literal <br> & &#60;',
  '| x \\ 🎯\n| second line |',
  '<!-- APOTO_POLL_V1:END -->',
  '   leading and trailing   ',
  '@@user [link](https://example.org)',
  'x'.repeat(2000),
].entries())
  test('Preserve exact comment ' + i, () => {
    const text = write(src, 'Reviewer A', change(null, c));
    assert.equal(readDocument(text).votes[0].comment, c);
    assert.equal(write(text, 'Reviewer A', change(null, c)), text);
  });
test('Voting preserves the source and trailing text', () => {
  const text = write(src, 'A', change(0)) + '\n## Notes\nUntouched\n';
  const updated = write(text, 'B', change(2));
  assert.ok(updated.startsWith(src));
  assert.ok(updated.endsWith('## Notes\nUntouched\n'));
  assert.equal(updated.split('APOTO_POLL_V1:START').length, 2);
});
test('The last rating can be removed without deleting a teammate', () => {
  let text = write(src, 'A', change(0));
  text = write(text, 'B', change(1));
  text = write(text, 'A', change(null));
  assert.deepEqual(
    readDocument(text).votes.map((v) => v.voter),
    ['B'],
  );
  assert.deepEqual(readDocument(write(text, 'B', change(null))).votes, []);
});
test('Only the supplied row is edited', () => {
  const text = write(src, 'A', change(0), change(1, 'ok', 'test'));
  const r = readDocument(write(text, 'A', change(null, 'ask')));
  assert.equal(r.votes.length, 2);
  assert.equal(r.votes[1].comment, 'ok');
});
for (const [i, row] of [
  change(-1),
  change(4),
  change(false),
  change('0'),
  change(0, 123),
  change(null, 'a'.repeat(2001)),
  change(0, '', 'missing'),
  {},
].entries())
  test('Reject invalid change ' + i, () => assert.throws(() => applyChanges(sample, [row], 'A')));
const saved = write(src, 'A', change(1));
for (const [i, s] of [
  saved + saved,
  saved.replace('START', 'BAD'),
  saved.replace('END', 'BAD'),
  saved.replace('keep', 'BAD'),
  saved.replace('| diff | Branch', '| edited | Branch'),
  saved.replace('| Voter |', '| Broken |'),
].entries())
  test('Fail closed on damaged vote block ' + i, () => assert.throws(() => readDocument(s)));
for (const [list, score, code] of [
  [[null], null, -1],
  [[0, 3], 0, -2],
  [[1, 3], -0.5, -2],
  [[1, 2], 0.5, -3],
  [[0, 0, 1], 5 / 3, 0],
  [[0, null], 2, 0],
  [[2], 0, 2],
  [[3], -2, 3],
  [[1], 1, 1],
]) {
  test('Tally ' + JSON.stringify(list), () => {
    const r = tally(list.map((rating) => ({ rating })));
    assert.equal(r.score, score);
    assert.equal(r.choice, code);
  });
}
test('Both export formats include voters without comments and comments without ratings', () => {
  const text = write(saved, 'B', change(null, 'look closely', 'test'));
  const r = compile(readDocument(text)),
    md = markdown(r);
  assert.equal(r.proposals[0].votes[0].voter, 'A');
  assert.match(md, /look closely/);
  assert.match(md, /A · keep/);
  assert.equal(r.proposals.at(-1).score, null);
});
