# Page Scripts search and AI Search

Page Scripts adds an in-memory source index and an optional read-only AI investigation. The Page Rules Options UI owns the inventory and results. The shared AI provider owns authenticated transport and function-calling formats. The existing OpenAI SDK and validation library cover the workflow with the current dependencies.

Search source explicitly uses the existing document-scoped reader and host access. The index holds at most 16 MiB of UTF-16 text with two concurrent reads and keeps the existing 2 MiB source and per-fetch limits. Search shows its coverage. Navigation, rescan, access revocation, and teardown invalidate the source index. Opening the inspector alone scans the existing metadata. Indexing and AI work begin on user action.

The selected provider receives the question, matched metadata, and bounded excerpts. The extension resolves tool requests against the scan and validates evidence IDs before rendering. In-memory turns count resent excerpts against the 24 KiB budget. AI Search has an eight-call limit and a 90-second deadline. A source search tool keeps partial coverage if its 20-second acquisition stage expires. The feature can be cancelled from the inspector. Provider rejection leaves local filters and source search available.

A synthetic 64-script search over 16.1 MB of UTF-16 source on the IdeaPad measured 10.0 ms median and 14.8 ms p95 over 15 searches. Source acquisition latency varies by host. Packaged-browser fixtures use local scripts and mock servers for compatible and OpenAI tool calls.
