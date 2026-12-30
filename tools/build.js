import { buildSync } from 'esbuild';

import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
const read = (p) => readFileSync(p, 'utf8').trimEnd();
const html = read('web/index.html')
  .replace('@@CSS', () => read('web/style.css'))
  .replace('@@OFL', () => read('assets/Inter-OFL.txt'));
const files = { ICON: 'mark.png', REG: 'regular.woff', BOLD: 'bold.woff' };
const template = html.replace(/@@(ICON|REG|BOLD)/g, (_, name) =>
  readFileSync('assets/' + files[name]).toString('base64'),
);
for (const team of [false, true]) {
  const js = buildSync({
    entryPoints: ['web/app.js'],
    bundle: true,
    define: { __TEAM__: String(team) },
    write: false,
    charset: 'utf8',
    minifySyntax: true,
    legalComments: 'none',
    target: 'es2022',
  }).outputFiles[0].text;
  let output = template.replace('@@CODE', () => js) + '\n';
  if (team)
    output = output
      .replaceAll('DEMO', 'TEAM')
      .replace(' · Demo', ' · Team')
      .replace("default-src 'none';", "default-src 'none'; connect-src 'self';")
      .replace('<main class="wrap">', '<main class="wrap" hidden>');
  if (/@@[A-Z]+/.test(output)) throw Error('Missing template asset');
  const directory = team ? '.worker-assets' : 'docs',
    path = directory + '/index.html';
  if (process.argv.includes('--check') && !team) {
    if (readFileSync(path, 'utf8') !== output)
      throw Error('Stale demo. Run npm run build and commit docs/index.html.');
  } else {
    mkdirSync(directory, { recursive: true });
    writeFileSync(path, output);
  }
  console.log(`${path} · ${Buffer.byteLength(output)} bytes`);
}
