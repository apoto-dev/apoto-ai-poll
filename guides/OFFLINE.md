![apoto-ai-poll by apoto lab](../assets/banner.webp)

# APOTO AI Poll · Browser demo

**Review AI proposals, find disagreements and turn votes into a brief for your next conversation.**

[На русском](OFFLINE.ru.md) · [Open the HTML source](../docs/index.html) · [MIT](../LICENSE)

## Try a release review

Open `docs/index.html` in a browser. Everything runs in one file, including the icons and fonts. Use **EN** to switch from Russian to English.

1. Choose a rating for any proposal. Select it again to clear it. Comments work with or without a rating.
2. Open **Results** and compare the strongest proposals with the ones that split the team. Alex, Sam and Jo are fictional participants in the sample.
3. Choose **Prepare for AI** to preview a prompt containing the votes and comments. Review it before copying it to your assistant. **Download report** offers Markdown and JSON.

## Bring your own ideas

Use **+ → Copy prompt** in a conversation that already has the project context. Paste the resulting Markdown back into the app. Each custom poll starts without sample votes.

```md
# Editor roadmap

| ID | Idea | Description |
|---|---|---|
| diff | Summarize changes | Explain changes before merging a branch. |
| local | Local models | Keep code on the developer's machine. |
```

Use unique IDs with 1–48 Latin letters, digits, hyphens or underscores, starting with a letter or digit. IDs are case insensitive. Escape a vertical bar as `\|`. The parser accepts English and Russian column names, up to 100 ideas and 100,000 characters.

**Scoring** uses the mean of Strong (+2), Keep (+1), Maybe (0) and Drop (−2). A positive rating alongside a Drop flags a split even if the average is positive. Blank ratings do not affect the mean.

## Storage and publishing

The demo stores the sample responses and one custom poll in browser local storage where available. Replacing a custom poll or returning from it to the demo removes that custom poll and its answers after confirmation. Export first. Clearing browser data also clears responses. Avoid sensitive data on shared devices and shared website origins.

The app does not contact a model, use a GitHub token or collect votes from other devices. For team-wide voting, use the [included Worker](DEPLOY.md).

To publish the static example, put the contents of `docs/` in the repository's `docs/` folder, including `.nojekyll`. In **Settings → Pages → Deploy from a branch**, select **main** and **/docs**. Only publish demo content. The site needs no custom workflow or build command. [GitHub Pages publishing guide](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site).

Code under [MIT](../LICENSE). Embedded Inter subsets under the [SIL Open Font License](../assets/Inter-OFL.txt).
