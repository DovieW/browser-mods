# Document rewrite rules

The Assistant can create, list, edit, enable, disable, reorder, and remove
document rewrite rules in the current settings profile. Its existing review
flow shows the affected rule and proposed changes. The worker checks rule
identity, version, and profile before changing storage. Reload with rules
checks the original document again before reloading. The inspection and
management tools are in the same catalog sent to the model and shown under
Tools in the sidebar. The changes add no permissions, observers, or polling.

Choose **Only when I reload with rules** in the Page Rules editor to use a
temporary debugger session. From **Page Scripts** for the target tab, choose
**Reload with rules**. Browser Mods attaches, reloads the same document, and
detaches after handling the final document response unless an automatic rule
still matches. Chrome shows its usual debugger notice during the attachment.
A 30-second timeout ends an attempt if a response never arrives. An on-demand
rule never attaches on its own and requires no repeated approval. Rules saved
before this option use their original automatic mode.

Page rules can remove a single exact text match from a UTF-8 HTML response before Chrome parses it. The rule editor accepts the text directly. AI Assistant can locate an inline script, propose removing its whole source or an exact fragment, and report the latest interception outcome for the tab. The assistant checks the selected document and source again at approval. The saved text stays in the existing local Page rules profile storage. The assistant sends the fingerprint and length for review rather than returning the saved source as a tool result.

The feature uses Chrome's existing debugger permission and the site's existing host access. An enabled rule attaches the debugger to matching regular tabs and intercepts Document responses with Fetch. Newly opened matching tabs may finish their first load before the debugger can attach. Reload after it is ready. Chrome displays its debugger notice while attached. Canceling the notice detaches and stops rewriting for that tab. DevTools opened on the tab can also disconnect the session. Debugger commands and full-page screenshot capture can share an existing Browser Mods session. Only the top-level frame is rewritten. A dynamically inserted script or changed script text may not exist in the original response. Missing text, multiple matches, unsupported encodings, and oversized documents pass through unchanged. Status is the latest observed outcome, and a fresh reload provides a current observation.

Rules are disabled by default. No rewrite-specific tab or debugger listeners remain registered when no rewrite rule is enabled. A local storage read discovers rules when the worker starts, and the existing settings listener enables or removes the observers on changes. An attached debugger remains connected while the tab matches, which Chrome itself uses to keep an active debugging session alive. There is no polling or artificial keepalive. The worker releases paused responses on failures and detaches when rules no longer apply. The response body is retrieved through Chrome's debugger and used only in memory. Rewriting is limited to 4 MiB after retrieval, with an early Content-Length check when present. Chrome may transiently buffer a larger body when its length is unknown. Existing response headers are retained apart from representation metadata that becomes invalid after modification.

No runtime dependencies or new permissions are introduced. Existing Zod validation and the Redact settings controls are reused. The packaged fixtures cover a successful pre-execution removal, gzip, CRLF, ambiguous matches, disabling the rule, assistant approval and status, and sharing the debugger with an assistant command. On the IdeaPad with Chromium 153 and 15 popup samples, a single 0.12.35 to 0.12.36 comparison with the feature disabled measured warm popup p50 41.4 to 42.1 ms and p95 53.7 to 61.7 ms. The 500-tab synthetic copy workload p95 was 1.66 to 1.00 ms. These are single-run measurements; they do not measure interception latency on large documents.
