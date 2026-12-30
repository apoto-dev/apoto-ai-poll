# Poll format

A file in `poll/` defines one ballot. Example files are [editor.md](../poll/editor.md) and [feedback.md](../poll/feedback.md). Only lowercase filenames matching `^[a-z0-9][a-z0-9_-]{0,63}\.md$` are listed. Keep the directory small. The Worker uses one GitHub Contents directory request, with no recursive scan.

```md
# Next release

| ID | Idea | Description |
|---|---|---|
| diff | Summaries | Explain the changes in the active branch. |
| local | Local models | Allow offline inference on compatible machines. |
```

- Use ID, Idea and Description, or ID, Идея and Описание. Column order does not matter. Use a separator with at least three hyphens per column.
- Start rows with a pipe. Escape a pipe as `\|`, a backslash as `\\` and a line break as `<br>`. Fenced examples are skipped. The interface renders cell content as text.
- IDs are case insensitive. Use 1–48 ASCII letters, digits, hyphens or underscores. Start with a letter or digit. IDs must be unique across the entire file. Renaming a title keeps the vote if the ID stays the same.
- Allow up to 100 proposals and 100,000 characters in the source. Keep comments within 2,000 characters. The complete file, including votes, must fit in 950,000 UTF-8 bytes. Archive a large poll by moving the entire file out of `poll/`.
- Use a new file for a new decision. Leave rated IDs intact. An orphaned vote or damaged managed block stops writes.

## Team storage

The Worker appends a Markdown table between `<!-- APOTO_POLL_V1:START -->` and `<!-- APOTO_POLL_V1:END -->`. Each row represents one (idea ID, participant alias) pair. Special characters in comments are encoded as numeric references. The block is managed by the Worker. Keep all proposals above it and edit only the source. Git retains past responses, including ones later removed.

## Validation and export

Use a fresh checkout of your data repository. Run these commands from the app root. With no arguments the validator checks the included examples.

```sh
npm run validate -- ../data/poll/editor.md
npm run -s results -- ../data/poll/editor.md
npm run -s results -- ../data/poll/editor.md --json
```

The report includes `title`, `mode`, `sampleVoters`, `weights` and `proposals`. Each proposal has an ID, text, a mean score or null, a display verdict and votes. For automation use the stable rating values `strong`, `keep`, `maybe`, `drop` and null. Verdict labels are localized in browser exports. Comments without a rating are retained but excluded from the mean. A split takes precedence over a tie.
