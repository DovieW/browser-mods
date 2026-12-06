# ChatGPT Markdown export

Browser Mods 0.11.2 adds **Copy ChatGPT conversation as Markdown** and **Download ChatGPT conversation as Markdown**. Both appear in the command palette and can be assigned a shortcut. They operate on the selected conversation branch, label each speaker, and preserve headings, lists, links, code, tables, and equations. Attached images appear as descriptions. A conversation can be exported once its response has finished.

## Access and lifecycle

Chrome grants temporary tab access through the toolbar icon or a shortcut. Export checks the captured tab against the active ChatGPT conversation before injection and again before writing the output. It reads message markup from the page in the isolated world. It makes no account API calls and stores no transcript in the extension. Markdown is sent to the clipboard or Chrome’s download manager.

Capture checks both ends of the scrolling thread and walks through overlapping groups of messages when ChatGPT renders only part of the conversation. A short-lived mutation observer waits for the page to settle after each scroll. Where ChatGPT exposes empty turn placeholders, export checks that each has a captured message. It restores the initial scroll position if the conversation remains selected and the user has left the page alone. The capture stops after a gap, navigation, pointer interaction, or 20 seconds. Limits are 3,000 messages and four million HTML characters. An interrupted capture leaves the clipboard and downloads untouched. No ChatGPT script, job, or page observer runs before invocation. [Chrome temporary tab access](https://developer.chrome.com/docs/extensions/develop/concepts/activeTab) · [Observed ChatGPT turn markup](https://github.com/maks-bond/chatgpt-conversation-exporter/blob/main/RUNNING_NOTES.md#observed-chatgpt-dom-2026-06-19)

## Dependencies

Turndown 7.2.5 handles HTML-to-Markdown conversion and Turndown Plugin GFM 1.0.2 handles tables, task lists, and strikethrough. The unified pipeline with rehype-remark and a Markdown stringifier would add an HTML and Markdown syntax tree for this use case. Turndown takes the existing DOM fragment directly. Its Node DOM fallback stays out of the build. The converter parses message HTML in a detached template, exports Markdown text, and loads only when an export reaches the offscreen document. Both MIT licenses ship with the extension. [Turndown](https://github.com/mixmark-io/turndown) · [Turndown Plugin GFM](https://github.com/mixmark-io/turndown-plugin-gfm) · [rehype-remark](https://github.com/rehypejs/rehype-remark)

## Performance

The lazy converter is 15.1 kB of minified JavaScript. Compared with the published 0.11.1 package, the worker grew 7.5 kB, the offscreen entrypoint grew 1.4 kB, and the popup entrypoint grew 44 bytes. Each build ran in three fresh Chromium 153 profiles on the IdeaPad, with 15 shortcut-layout popup opens per profile. These are medians of the three profiles in milliseconds.

| Workload                               | 0.11.1 | 0.11.2 |
| -------------------------------------- | -----: | -----: |
| Browser launch and worker ready        |  489.5 |  459.2 |
| First popup open                       |  205.3 |  205.5 |
| Warm popup P50                         |  125.1 |  119.0 |
| Warm popup P95                         |  153.2 |  135.8 |
| Copy links across 500 mock tabs, P95   |    2.5 |    4.8 |
| Copy links across 1,000 mock tabs, P95 |    5.5 |    6.3 |

The export fixture copied four fully rendered messages in about 0.44 seconds and a 24-message virtualized conversation in 3.05 seconds. Capture pays the cost of scrolling and waiting for rendered messages only when invoked.

## Verification

The packaged browser fixture checks both palette commands, compares a completed `.md` download to the clipboard, and verifies formatting, Unicode, and scroll restoration. It exercises a recycled message list, persistent empty turn placeholders, a missing turn, a gap in the virtual list, an unfinished response, and a conversation change. The fixture uses the unmodified manifest and Chrome’s toolbar gesture to grant temporary access. A signed-in ChatGPT session remains unverified.
