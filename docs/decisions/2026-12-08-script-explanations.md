# Explain page scripts

Page rules owns script source retrieval, local syntax evidence and optional explanations. The Options page uses the original scan’s Chrome document ID for source retrieval. Browser Mods loads Acorn and its walker when analysis starts and the existing OpenAI SDK when using the OpenAI provider. All run on demand. There are no page observers, polling or new manifest permissions. Analysis ends on cancellation, page navigation or view disposal. The explanation queue uses two concurrent requests, a 2 MiB source limit and a 64 KiB payload budget per script.

Provider preferences follow Settings Profiles. IndexedDB holds device keys and successful explanations. Web Crypto uses PBKDF2-HMAC-SHA256 with 600,000 iterations and AES-GCM for opt-in key sync, with fresh salt and IV per write and authenticated profile and endpoint binding. Chrome Sync carries ciphertext outside the profile export and recovery records. Chrome session storage holds the unlocked key until the extension reloads or the session ends. The data sent to AI is selected code and its type. Script source and the provider response are treated as untrusted text.

Using disposable Chromium 153.0.8010.12 sessions on the IdeaPad host, the shortcut-popup benchmark across 15 opens compared version 0.12.5 with 0.12.6. First-open latency was 167 to 199 ms, warm median was 104 to 92 ms, and warm P95 was 125 to 111 ms. The first-open figure is a single cold sample. Acorn and the browser SDK contributed lazy chunks of about 125 kB and 396 kB before compression. Bundle checks enforce that the SDK is reachable only from Options. Normal browsing does no script analysis or provider work.

## Shared provider settings in 0.12.7

Maintenance → AI provider owns configuration, credential handling and text requests. Page scripts supplies the analysis prompt and keeps the result cache. Other Options features can use the same profile configuration and request API. The settings key, credential slots and database from 0.12.6 carry forward directly. The settings page uses the same pinned shadcn Select and Checkbox adapters as the rest of the workspace.

The 0.12.7 disposable-browser benchmark measured 148 ms on first open, 107 ms warm median and 122 ms warm P95 across 15 shortcut-popups. The equivalent release baseline was 199 ms, 92 ms and 111 ms. The provider page is loaded on navigation, and opening it performs no provider requests.
