# Models overview
Source: https://platform.claude.com/docs/en/about-claude/models/overview.md (retrieved 2026-12-13)

## Key facts
- Haiku 5.5 Claude API ID: `claude-haiku-5-5`. The alias row repeats the same string. The page says every Claude model ID is a pinned snapshot, and dateless IDs are their own snapshot.
- Haiku 5.5 is described as "For high-volume, latency-sensitive tasks such as classification, extraction, and routing". Comparative latency: "Fastest".
- Context window: 1M tokens. Max output: 128K tokens (synchronous Messages API). Batch API: up to 300k output with beta header `output-300k-2026-03-24`.
- Pricing (Haiku 5.5): "From $0.10 / input MTok, From $0.50 / output MTok". The page gives only "from" prices, with no exact rate.
- Pricing notes: Batch requests are 50% off. Prompt cache reads cost 10% of base input price (the page footnote singles out 5% for Opus 5.5 and Sonnet 5.5, and 2.5% for Fable 5.2 and 5.1; no Haiku-specific cache rate is given).
- Thinking: "Adaptive" for Haiku 5.5. Default effort: `medium`. Effort doc link was not fetched.
- Extended thinking (`thinking.type` "enabled" + `budget_tokens`) is deprecated on Opus 4.6 and Sonnet 4.6 and "not accepted on later models".
- Knowledge cutoff: reliable knowledge and training data both Jun 2026.
- Retirement: "Not sooner than October 7, 2027" (Haiku 5.5).
- Bedrock ID for Haiku 5.5: `anthropic.claude-haiku-5-5`. Google Cloud, Microsoft Foundry and Claude Platform on AWS use `claude-haiku-5-5`.
- Other models on the page for comparison: Sonnet 5.5 `claude-sonnet-5-5` ($2/$10 per MTok); Opus 5.5 `claude-opus-5-5` ($4/$20); Opus 5 ($5/$25); Fable 5.2 `claude-fable-5-2` ($8/$40); Haiku 4.5 `claude-haiku-4-5-20251001` (200K context, 64K max output, $1/$5).
- Models API (`models/list`) returns `max_input_tokens`, `max_tokens`, and a `capabilities` object (includes `thinking.types`, `server_tools`).

## Code shapes from the page
- Adapted (not verbatim), for use in the function:
  const MODEL = "claude-haiku-5-5";

## Notes for Beach Day
- Use `claude-haiku-5-5` for the lowest-latency tier, and set `max_tokens` explicitly (128K is the ceiling, not a default for a 60 s function).
- Haiku 5.5 is at the 1M context ceiling, so prompt size is unlikely to be the constraint; the 60 s wall clock is.
- Default effort is `medium`; set effort explicitly if you want a different trade-off. The effort page was not read.

---
How this note was obtained: read from the official Claude API docs (platform.claude.com, Markdown versions of the pages) on 2026-12-13. Quoted text is verbatim; "Notes for Beach Day" are our own translation.

## Beach Day model mapping (from docs/04-agent-console.md, consistent with the page above)
| Agent `model:` field | Model ID used by the console function |
| --- | --- |
| `opus`, omitted, `inherit` | `claude-opus-5-5` (default effort `medium`; thinking can't be disabled) |
| `sonnet` | `claude-sonnet-5-5` |
| `haiku` | `claude-haiku-5-5` |
