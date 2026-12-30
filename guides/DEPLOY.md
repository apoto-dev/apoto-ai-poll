# Deploy a team poll

The browser demo and GitHub Pages need no server configuration. Follow this guide when multiple people need to share responses. The Worker serves the UI and API on one origin and writes votes to a separate GitHub repository.

## 1. Prepare the data

1. Create a private GitHub repository for ballots. Commit [the sample](../poll/editor.md) to `poll/editor.md` on a branch that allows direct commits. Avoid unrelated files in `poll/`. Each invitation can see **every** listed poll and all responses.
2. Create a [fine-grained access token](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/managing-your-personal-access-tokens) restricted to that repository, with **Contents → Read and write**. Choose an expiration date. Organization policies may require approval.
3. Clone the app and use Node 24. If another Worker already uses the name `apoto-ai-poll`, change `name` in [wrangler.jsonc](../wrangler.jsonc) before deploying.

```sh
git clone https://github.com/apoto-dev/apoto-ai-poll.git
cd apoto-ai-poll
npm ci
npm run setup
```

Enter the data repository (`owner/name`), data branch, distinct short aliases separated by commas, and the token at the hidden prompt. Setup creates a local, ignored `.dev.vars` with four values.

| Secret | Purpose |
| --- | --- |
| POLL_REPO | Data repository |
| POLL_BRANCH | Data branch, default main |
| POLL_USERS | Private JSON mapping of random invite keys to unique aliases |
| GITHUB_TOKEN | Credential for the GitHub Contents API |

Never attach this file to a bug report. Setup refuses to overwrite an existing file. For noninteractive setup use private environment variables `POLL_REPO`, `POLL_BRANCH`, `POLL_NAMES` and `APOTO_SETUP_TOKEN`. Avoid pasting secrets into command history.

## 2. Verify and deploy

```sh
npm run check
npm run dry-run
npx wrangler login
npx wrangler whoami
npm run deploy
```

Check the account and Worker name before the last command. The deploy script builds the assets and provides the four secrets with Wrangler's `--secrets-file`. No account ID, private repository URL or invitations need to be committed.

For a local test use `npm run dev` and run `npm run links -- http://127.0.0.1:8787` in a second terminal. The local Worker uses the GitHub repository specified in `.dev.vars`. A local save **really commits** there. Use a disposable repository for experiments.

## 3. Invite and verify

Replace the example origin with the HTTPS origin printed by Wrangler. Use a private terminal.

```sh
npm run links -- https://poll.example.org
```

Send each participant only their own link. Anyone holding it can act as that alias. Opening an invitation exchanges the fragment for a seven-day HttpOnly cookie. The client clears the fragment from the address bar. The invitation remains reusable until revoked. Sign out on shared devices.

Open two links in separate browser profiles, save different answers and refresh the results. Verify the commit in the data repository. An unauthenticated request to `/api/polls` should return 401. The page shell and `/api/health` are public. Health reports liveness only.

## 4. Operate

- **New poll** — commit another [valid file](FORMAT.md) to `poll/` in the data branch. Refresh the list. No Worker deployment is needed.
- **Revoke access** — remove the matching key from POLL_USERS in the local file and redeploy. The Worker checks the current mapping on each API request. For full rotation, move the old file to a secure location outside the checkout, rerun setup and redeploy. Keep aliases stable to preserve ownership.
- **Expired token** — replace only GITHUB_TOKEN and redeploy. Never repurpose a participant alias.
- **Conflict** — copy unsaved notes before refreshing. The Worker retries concurrent file updates up to four times. It rejects changed proposals and stale edits to the same user's answer.
- **Private data** — aliases, ratings and comments are visible to invitees and people with repository access. Removing a vote does not erase Git history. Check permission before sending a report to an external model.
- **Scale** — designed for small asynchronous teams. Each save reads and conditionally updates one file. This is unsuitable for anonymous public elections, high-volume polling or secret ballots.

| Symptom | Check |
| --- | --- |
| 401 | Open a fresh personal link, allow cookies, verify the invite still exists. |
| 409 | Check for a newer response or a changed source, then refresh. |
| 413 or 422 | Verify [size and formatting](FORMAT.md), including the managed block. |
| 502 | Check repository, branch, GitHub token permissions, branch rules and API availability. |
| 503 | Verify all four secret names, aliases and JSON syntax. |

[Cloudflare Worker secrets](https://developers.cloudflare.com/workers/configuration/secrets/) · [GitHub Contents API](https://docs.github.com/en/rest/repos/contents)
