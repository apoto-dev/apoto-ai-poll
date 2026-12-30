import { parseEnv } from 'node:util';

import { readFileSync } from 'node:fs';
function printLinks() {
  const target = new URL(process.argv[2]);
  const local =
    ['localhost', '127.0.0.1', '[::1]'].includes(target.hostname) && target.protocol === 'http:';
  if (
    (target.protocol !== 'https:' && !local) ||
    target.pathname !== '/' ||
    target.username ||
    target.password ||
    target.search ||
    target.hash
  )
    throw Error();
  const users = JSON.parse(parseEnv(readFileSync('.dev.vars', 'utf8')).POLL_USERS);
  console.error('Private invitations. Give each person only their own link.');
  for (const [key, name] of Object.entries(users)) {
    if (!/^[a-f0-9]{64}$/.test(key) || typeof name !== 'string') throw Error();
    console.log(`${name}  ${target.origin}/#k=${key}`);
  }
}
try {
  printLinks();
} catch {
  console.error('Run setup first. Pass the HTTPS origin or a loopback development URL.');
  process.exitCode = 1;
}
