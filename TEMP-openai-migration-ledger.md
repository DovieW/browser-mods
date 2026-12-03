# OpenAI SDK migration ledger

The approved release uses the official TypeScript SDK in an on-demand helper
companion. Existing local credentials and the Rust native host continue to
own key loading and Chrome authorization. A length-delimited private pipe
carries the key to the companion. The codec uses 24 kHz PCM and bounded
in-memory queues. Temporary audio is discarded when capture ends.

## Workloads and decisions

- **Appearance choice** and **meeting notes** remain synchronous structured
  Responses requests. They use GPT-6.1 Terra, the documented replacement for
  the retiring GPT-5-mini, with reasoning off, bounded output, the existing
  instructions and schemas, and `store: false`. The site lookup sends only
  the bounded list of controls. Notes generation sends the transcript on
  request. [OpenAI deprecations](https://developers.openai.com/api/docs/deprecations)
- **Meeting audio** uses the SDK's file transcription endpoint for ordered
  Chunks and its transcription WebSocket for Realtime. Chunks is the initial
  mode. Each mode keeps its own model choice. Stop and the meeting time limit
  drain accepted audio. One recoverable socket loss resumes with new audio
  and marks interrupted audio in the transcript.
- **Compatibility** preserves the old desktop and one-shot transcript
  actions during upgrade. New recording options require the new helper
  protocol. The extension shows an update message if the helper is too old.

## API capabilities reviewed

The two Responses operations send one independent request each. Browser Mods
owns their state locally. They use Structured Outputs and existing explicit
output limits with the normal processing tier. Streaming text, Responses
WebSocket mode, provider-managed history, conversation compaction, tools,
message phases, and verbosity controls have no role in these two calls.
There is no new prompt-cache key, retention override, or provider residency
setting. Realtime audio uses the separate transcription API.

## Verification

The SDK fixture checks the multipart WAV request and structured Responses
parameters. The local WebSocket fixture verifies the transcription handshake
and ordering of completions. The chunk fixture checks overlapping audio and a
force send during an upload. The compiled Kubuntu helper passes a framed
startup, silent-audio, flush and shutdown smoke test. No live OpenAI credential
was present during these checks.
