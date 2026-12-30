function splitRow(line) {
  let s = line.trim();
  if (s.startsWith('|')) s = s.slice(1);
  if (s.endsWith('|')) s = s.slice(0, -1);
  const cells = [];
  let current = '';
  let escaped = false;
  for (const ch of s) {
    if (escaped) {
      current += ch;
      escaped = false;
      continue;
    }
    if (ch === '\\') {
      current += ch;
      escaped = true;
      continue;
    }
    if (ch === '|') {
      cells.push(current.trim());
      current = '';
    } else current += ch;
  }
  cells.push(current.trim());
  return cells;
}

function separator(cells) {
  return cells.every((c) => /^:?-{3,}:?$/.test(c));
}

function cell(value) {
  return String(value ?? '')
    .replace(/\\/g, '\\\\')
    .replace(/\|/g, '\\|')
    .replace(/\r?\n/g, '<br>');
}

function uncell(value) {
  return String(value ?? '')
    .replace(/<br\s*\/?>(?:\n)?/gi, '\n')
    .replace(/\\\|/g, '|')
    .replace(/\\\\/g, '\\');
}

function parseTable(s, t = (_, en) => en) {
  s = s.replace(/\n{1,2}$/, '');
  if (s.length > 100000)
    throw Error(t('Текст длиннее 100 000 символов.', 'Limit the input to 100,000 characters.'));
  const lines = s.split(/\r?\n/).map((x) => x.trim()),
    ids = new Set(),
    out = [];
  for (let a = 0; a < lines.length - 1; a++) {
    if (/^(```|~~~)/.test(lines[a])) {
      const fence = lines[a].slice(0, 3);
      while (++a < lines.length && !lines[a].startsWith(fence)) {}
      continue;
    }
    if (!lines[a].startsWith('|') || !lines[a + 1].startsWith('|')) continue;
    const cols = splitRow(lines[a]).map((x) => x.toLowerCase()),
      d = splitRow(lines[a + 1]);
    const i = cols.indexOf('id'),
      j = cols.findIndex((x) => ['идея', 'idea'].includes(x)),
      k = cols.findIndex((x) => ['описание', 'description'].includes(x));
    if (Math.min(i, j, k) < 0 || cols.length !== d.length || !separator(d)) continue;
    if (new Set(cols).size !== cols.length) throw Error(t('Повтор заголовка', 'Duplicate header'));
    a++;
    while (lines[a + 1]?.startsWith('|')) {
      const row = splitRow(lines[++a]).map(uncell),
        id = row[i]?.toLowerCase();
      if (
        !/^[a-z0-9][a-z0-9_-]{0,47}$/.test(id || '') ||
        ids.has(id) ||
        !row[j]?.trim() ||
        !row[k]?.trim() ||
        row.length !== cols.length
      )
        throw Error(
          t(
            'Проверьте ID, название и число колонок в строке ',
            'Check the ID, idea and column count on line ',
          ) +
            (a + 1),
        );
      ids.add(id);
      out.push({ id, title: row[j], desc: row[k], icon: 'file', team: [] });
      if (out.length > 100) throw Error(t('До 100 предложений.', 'Up to 100 ideas.'));
    }
  }
  if (!out.length)
    throw Error(
      t(
        'Нужна Markdown-таблица с колонками ID, Идея и Описание.',
        'Use a Markdown table with ID, Idea and Description.',
      ),
    );
  return out;
}
const ratings = ['strong', 'keep', 'maybe', 'drop'],
  weights = [2, 1, 0, -2];
function tally(votes) {
  const count = [0, 0, 0, 0];
  for (const v of votes) if (v.rating !== null) count[v.rating]++;
  const n = count.reduce((a, b) => a + b, 0),
    max = Math.max(...count);
  const score = n ? count.reduce((sum, c, i) => sum + c * weights[i], 0) / n : null;
  const choice = !n
    ? -1
    : count[0] + count[1] && count[3]
      ? -2
      : count.filter((x) => x === max).length > 1
        ? -3
        : count.indexOf(max);
  return { count, n, score, choice };
}
function report(rows, title, mode, sampleVoters) {
  const entries = rows.slice().sort((a, b) => (b.score ?? -3) - (a.score ?? -3));
  return {
    title,
    mode,
    sampleVoters,
    weights: Object.fromEntries(ratings.map((v, i) => [v, weights[i]])),
    proposals: entries.map((x) => ({
      id: x.id,
      idea: x.title,
      description: x.desc,
      score: x.score === null ? null : Number(x.score.toFixed(3)),
      result: x.result,
      votes: x.votes.map((v) => ({
        voter: v.name,
        rating: ratings[v.rating] ?? null,
        comment: v.comment,
      })),
    })),
  };
}
function markdown(r, t = (_, en) => en) {
  const safe = (s) =>
    cell(
      String(s)
        .replace(/[<>]/g, (c) => (c === '<' ? '&lt;' : '&gt;'))
        .replace(/\r/g, ' '),
    ).replace(/([`*_[\]])/g, '\\$1');
  const lines = [
    '# ' + safe(r.title),
    '',
    r.mode === 'team'
      ? t('Опрос команды.', 'Team poll.')
      : r.mode === 'local'
        ? t('Личный опрос.', 'Personal poll.')
        : t(
            'Демонстрация. Alex, Sam и Jo — вымышленные участники.',
            'Demo. Alex, Sam and Jo are sample voters.',
          ),
    '',
    t(
      'Балл — среднее по оценкам. Комментарии без оценки в расчёт не входят.',
      'Score is the mean of ratings. Comments without a rating do not affect it.',
    ),
    '',
    ratings.map((x, i) => `${x} = ${weights[i]}`).join(' · '),
    '',
    t('| ID | Идея | Балл | Итог |', '| ID | Idea | Score | Result |'),
    '|---|---|---:|---|',
  ];
  for (const x of r.proposals)
    lines.push(`| ${safe(x.id)} | ${safe(x.idea)} | ${x.score ?? '—'} | ${x.result} |`);
  for (const x of r.proposals) {
    lines.push('', '## ' + safe(x.idea), '', safe(x.description), '');
    for (const v of x.votes)
      lines.push(`- ${v.voter} · ${v.rating || '—'}${v.comment ? ' — ' + safe(v.comment) : ''}`);
  }
  return lines.join('\n') + '\n';
}
export { splitRow, cell, uncell, parseTable, ratings, weights, tally, report, markdown };
