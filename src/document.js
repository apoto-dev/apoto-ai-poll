import { parseTable, ratings, splitRow, tally, report } from './core.js';

import { mergeVotes } from './merge.js';

const START = '<!-- APOTO_POLL_V1:START -->',
  END = '<!-- APOTO_POLL_V1:END -->';
const header = '| ID | Voter | Rating | Comment |',
  separator = '|---|---|---|---|';
export const fileName = /^[a-z0-9][a-z0-9_-]{0,63}\.md$/;
export const validName = (n) =>
  typeof n === 'string' && /^[\p{L}\d][\p{L}\d ._-]{0,39}$/u.test(n) && n === n.trim();

// Preserve literal pipes, marker strings and newlines in Markdown cells.
function encode(s) {
  return s.replace(/[\x00-\x20\\|<>&`*_[\]@~]/gu, (c, i) =>
    c === ' ' && i > 0 && i < s.length - 1 ? ' ' : `&#${c.codePointAt(0)};`,
  );
}
function decode(s) {
  return s.replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)));
}
function check(ok) {
  if (!ok) throw new Error('Invalid vote block or input. Verify the poll format.');
}
export function readDocument(text) {
  check(!text.includes('<!-- RESEARCH_POLL_'));
  const parts = text.split(START),
    before = parts[0];
  check(parts.length <= 2 && !before.includes(END));
  const suffix = parts.length === 2 ? parts[1].split(END) : null;
  if (suffix) check(suffix.length === 2);
  const ideas = parseTable(before),
    votes = [],
    seen = new Set();
  if (suffix) {
    const [heading, h, sep, ...lines] = suffix[0].trim().split(/\r?\n/);
    check(heading === '## Votes' && h === header && sep === separator);
    for (const line of lines) {
      const parts = splitRow(line);
      check(parts.length === 4);
      const [id, voter, choice, comment] = parts.map(decode),
        key = JSON.stringify([id, voter]);
      check(
        ideas.some((x) => x.id === id) &&
          validName(voter) &&
          !seen.has(key) &&
          (choice === '-' || ratings.includes(choice)) &&
          comment.length <= 2000,
      );
      seen.add(key);
      votes.push({ id, voter, rating: choice === '-' ? null : ratings.indexOf(choice), comment });
    }
  }
  return { before, after: suffix?.[1] ?? '\n', ideas, votes };
}
export function applyChanges(doc, changes, voter) {
  check(
    validName(voter) &&
      Array.isArray(changes) &&
      changes.length > 0 &&
      changes.length <= doc.ideas.length,
  );
  const seen = new Set();
  const input = changes.map(({ id, rating, comment }) => {
    check(doc.ideas.some((x) => x.id === id) && !seen.has(id));
    check(
      (rating === null || (Number.isInteger(rating) && rating >= 0 && rating < 4)) &&
        typeof comment === 'string' &&
        comment.length <= 2000,
    );
    seen.add(id);
    return { id, rating, comment };
  });
  const votes = mergeVotes(doc.votes, input, voter);
  const lines = votes.map(
    (v) => `| ${v.id} | ${encode(v.voter)} | ${ratings[v.rating] ?? '-'} | ${encode(v.comment)} |`,
  );
  const prefix = doc.before.endsWith('\n\n') ? '' : doc.before.endsWith('\n') ? '\n' : '\n\n';
  return (
    doc.before +
    prefix +
    [START, '## Votes', header, separator, ...lines, END].join('\n') +
    doc.after
  );
}
export function compile(doc) {
  const rows = doc.ideas.map((r) => {
    const votes = doc.votes.filter((v) => v.id === r.id).map((v) => ({ ...v, name: v.voter }));
    const totals = tally(votes),
      choice = totals.choice;
    return {
      ...r,
      ...totals,
      votes,
      result: ratings[choice] ?? { '-1': 'Unrated', '-2': 'Split opinion', '-3': 'Tie' }[choice],
    };
  });
  return report(rows, doc.before.match(/^# +(.+)$/m)?.[1] || 'Poll', 'team', []);
}
