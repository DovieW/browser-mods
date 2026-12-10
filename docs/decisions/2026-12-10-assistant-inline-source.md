# Inspect inline JavaScript from the Assistant

The Assistant searches and reads inline JavaScript in the live top-level document on a site with existing access. Use the script inventory to find source references or use literal search to find a specific string. The tool reports offsets and returns a continuation cursor when a scan or excerpt is incomplete. It masks common credential patterns before sending excerpts to the configured AI provider.

This uses the Assistant's existing isolated-world page adapter and validates the tab, URL, and document through the same path as DOM and computed style inspection. Each search scans a bounded character window over at most 32 script elements and returns at most eight excerpts. Reads return at most 1,800 characters per call. There is no additional permission, page observer, or idle workload.

The debugger currently supports temporary screenshot attachments. The Assistant uses the live DOM to locate script elements and the Resource Timing API for browser-recorded timings. Script execution contexts, request stacks, and document response bodies would require a separate debugger integration. The existing screenshot adapter has no retained network or execution data to expose.
