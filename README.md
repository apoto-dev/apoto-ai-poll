![APOTO AI Poll · apoto lab](assets/banner.webp)

# APOTO AI Poll

**Turn an AI shortlist into a team decision.** Paste a Markdown table, rate each idea and give your assistant a report that preserves disagreements, comments and unanswered questions.

[![Check](https://github.com/apoto-dev/apoto-ai-poll/actions/workflows/check.yml/badge.svg)](https://github.com/apoto-dev/apoto-ai-poll/actions/workflows/check.yml) [![MIT](https://img.shields.io/badge/license-MIT-35d99c?style=flat-square&labelColor=18211e)](LICENSE) [![Node](https://img.shields.io/badge/Node.js-22.12%2B-35d99c?style=flat-square&labelColor=18211e)](package.json)

**[Download the offline demo](https://github.com/apoto-dev/apoto-ai-poll/raw/refs/heads/main/docs/index.html)** · [Русский](README.ru.md) · [Deploy for a team](guides/DEPLOY.md) · [Agent skill](skills/ai-poll/SKILL.md)

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="assets/review.webp">
  <img src="assets/review.gif" alt="Rating editor proposals, opening the team results and preparing a JSON brief for an assistant">
</picture>

## Try a decision in one minute

1. Save [index.html](docs/index.html) and open it in your browser. The demo has six proposals and three fictional reviewers.
2. Rate **Local models**. Choose **Drop** to see how an objection changes the verdict even when the average stays positive.
3. Open **Results** and expand the votes. Leave a comment without rating an idea, or click a selected rating again to remove it.
4. Choose **Prepare for AI** to preview a prompt with the results, or download a Markdown or JSON report.

The app makes no model calls. You choose the assistant, review the data and decide what to share. No model key or browser extension is needed.

## Choose a mode

| | Standalone / GitHub Pages | Cloudflare Worker |
|---|---|---|
| Best for | A personal review or portfolio demo | A small team reviewing the same proposals |
| Source | Paste Markdown into **New poll** | One `poll/*.md` file per decision |
| Responses | Browser local storage | Commits in your data repository |
| Access | No setup | Personal invitations, one per alias |
| Setup | [One HTML file](guides/OFFLINE.md) | [Wrangler and GitHub](guides/DEPLOY.md) |

The static demo keeps answers on each device. In team mode, invited participants can see each other's saved ratings and comments. Keep real ballots in a **separate private repository**.

## Bring your own proposals

Ask your assistant to use the [creation prompt](prompts/create-poll.md). The smallest useful ballot looks like this.

```md
# Next release

| ID | Idea | Description |
|---|---|---|
| local | Local inference | Keep code on the machine at the cost of higher memory use. |
| diff | Branch summaries | Flag risky edits before review, with a second pass for accuracy. |
```

**Strong** +2 · **Keep** +1 · **Maybe** 0 · **Drop** −2. A positive rating alongside a Drop flags a split. Unrated comments remain visible without affecting the average.

Use the [analysis prompt](prompts/analyze-results.md) to identify open questions. Once the owner chooses the accepted IDs, use the [backlog prompt](prompts/generate-backlog.md) to draft acceptance criteria.

## Run the team edition

Use Node.js 24 and a private data repository containing a copy of [poll/editor.md](poll/editor.md). See the [deployment guide](guides/DEPLOY.md) for permissions and invitation handling.

```sh
npm ci
npm run setup
npx wrangler login
npm run deploy
```

The Worker lists polls from GitHub on demand. A save sends only edited rows. The Worker resolves the voter from the session, reads the latest file and commits against its blob SHA. After a conflict it rereads the file, merges unrelated changes and rejects stale edits to the same answer. Adding a new poll needs no redeployment.

## Develop and verify

```sh
npm ci
npm run build
npm run check
npm run dry-run
```

Both modes share [the interface](web/) and [the parser and scoring code](src/core.js). The build embeds scripts, fonts and the icon into a standalone HTML file. The Worker build uses the same sources with an authenticated API. CI runs without production credentials.

[Data format and CLI](guides/FORMAT.md) · [AI workflow](guides/AI_GUIDE.md) · [Contributor notes](AGENTS.md) · [Changelog](CHANGELOG.md)

[MIT](LICENSE) · apoto lab · Embedded Inter subsets under the [SIL Open Font License](assets/Inter-OFL.txt).
