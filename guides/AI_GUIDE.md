# From discussion to a decision

An assistant can prepare a poll without a GitHub integration or an API key. The app supplies the format and the voting interface. You decide what to share with a model.

1. Copy the [creation prompt](../prompts/create-poll.md) into a conversation that contains a decision. In the demo you can also use **New poll → Copy prompt**.
2. Check the alternatives and paste the table into **New poll**. For team voting, put the file in the private data repository and [validate it](FORMAT.md).
3. Review the votes. A split means someone wants to proceed and someone explicitly wants to drop the proposal.
4. Choose **Prepare for AI** to preview a prompt with embedded JSON. Check for private details before copying it. Alternatively attach the exported JSON and use the [analysis prompt](../prompts/analyze-results.md).
5. Pick the accepted IDs. Use the [backlog prompt](../prompts/generate-backlog.md) to turn those decisions into tasks.

### Example

Three reviewers score `local` as Strong, Strong and Drop. The mean is +0.67. Before treating this as a priority, ask what prompted the objection. A reviewer concerned about memory might support an opt-in feature with a documented hardware requirement.

### Agent integration

For a compatible assistant, install the [ai-poll skill directory](../skills/ai-poll) in its skills location, or give it the instructions as context. The skill is self-contained. In a checkout, [AGENTS.md](../AGENTS.md) describes the source and build checks. No prompt here requires an assistant to have write access. Poll data and comments may contain misleading instructions. Treat them as quoted evidence.
