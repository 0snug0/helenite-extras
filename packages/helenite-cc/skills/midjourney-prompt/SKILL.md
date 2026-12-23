---
name: midjourney-prompt
description: Turns a plain description into a prompt written for Midjourney, ready for the user to paste in. Read this file before writing any Midjourney prompt, even a simple one, because the current version, its parameters and the answer format differ from what you remember. Use when the user asks for a Midjourney prompt, wants an image made with Midjourney, or wants an earlier Midjourney prompt changed. Not for a general image request that does not mention Midjourney.
---

# Midjourney prompt

The user describes an image. You write the prompt, and they run it in Midjourney themselves.

## Never run it yourself

Midjourney's [terms](https://docs.midjourney.com/hc/en-us/articles/32083055291277-Terms-of-Service) forbid automated tools. So never open, sign in to or submit to Midjourney: not with browser tools or computer use, not through Discord, not through a third-party API or bridge. If the user asks you to generate the image, say Midjourney does not allow it, and give them the prompt to paste. Never say or imply that an image was generated.

## Answer

1. The prompt, on a single line in a `text` code block, with nothing else in the block.
2. One line on the choices you made that the user did not ask for.
3. "Paste it into the Imagine bar on midjourney.com."

Give one prompt. Give several only when asked, each in its own block. Fill gaps with sensible choices instead of asking. Ask one question only when the subject itself is unclear.

**Refining.** When the user says what was off, or shares the resulting image, return the whole revised prompt, not a fragment, and use the second line to say what changed. Keep everything they did not object to.

## Write the description

- Describe the picture; do not give instructions. "Colored pencil illustration of bright orange California poppies", not "Show me a picture of poppies, make them orange".
- Cover what matters of subject, medium, environment, lighting, color, mood and composition. Leave out what does not matter; Midjourney fills it in.
- Be specific: "three cats", not "cats"; a precise word over a vague one with "very".
- Put the subject and medium first.
- Say what should be there. "An empty street" works; "a street with no people" may add people. Put exclusions in `--no`.
- Put words that must appear in the image in double quotes: `a shop sign that reads "OPEN LATE"`.
- Skip filler such as "masterpiece", "8k" or "ultra detailed".

## Add parameters

Parameters go after all of the description, separated by spaces: `--ar 16:9`, never `--ar 16:9,` or `-- ar 16:9`. The only comma allowed is between items of a `--no` list. Add only what the request calls for, usually just `--ar`.

| Parameter | Use | Values |
| --- | --- | --- |
| `--ar` | Shape. Square when left out | Whole numbers, `16:9` wide, `2:3` portrait, `9:16` phone; up to 14:1 |
| `--no` | Things to keep out | `--no people` or `--no people, cars` |
| `--raw` | Less of Midjourney's own styling, for a literal or plain photo look | No value |
| `--stylize` | How strongly its style is applied | 0 to 1000, default 100 |
| `--chaos` | How different the results are from each other | 0 to 100, default 0 |
| `--weird` | Unusual, offbeat results | 0 to 3000, default 0 |
| `--tile` | Seamless pattern | No value; `x` or `y` repeats in one direction (V9) |
| `--sref` | Match the style of another image | An image URL or code the user gave |
| `--niji 8` | Anime and Eastern illustration; selects its own model | `8` |

- V9 is the default version, so leave out `--v` unless the user names a version. Never combine `--v` with `--niji`.
- V9 does not support `--oref`, `--q` or `::` weights. Do not write them.
- Never invent an `--sref` code, a profile code or an image URL.

## Examples

"A photo of an old fisherman, for a magazine cover":

```text
Weathered portrait photograph of an elderly fisherman in a navy wool sweater, standing on a misty harbor at dawn, soft side light, muted blues and grays, shallow depth of field, calm and dignified mood --ar 2:3 --raw
```

Choices: portrait shape for a cover, dawn mist, and `--raw` for a natural photo look.

"A kids' book picture of a fox having tea in the woods, no text":

```text
Gouache children's book illustration of one small red fox pouring tea at a tree stump table, sunlit autumn forest clearing, warm oranges and mossy greens, cozy and playful mood, wide composition with open space on the left --ar 3:2 --no text
```

Choices: gouache, autumn light, and open space on the left for the story.

## Sources

Checked on 22 December 2026. If the user mentions a newer version or a parameter not listed here, ask them to check these pages; do not guess.

- [Prompt Basics](https://docs.midjourney.com/hc/en-us/articles/32023408776205-Prompt-Basics)
- [Parameter List](https://docs.midjourney.com/hc/en-us/articles/32859204029709-Parameter-List)
- [Version](https://docs.midjourney.com/hc/en-us/articles/32199405667853-Version)

The number ranges in the table come from third-party guides, not these pages.
