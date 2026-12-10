# Approved DevTools metadata for the AI Assistant

The Assistant can inspect parsed scripts and optionally watch request metadata for three seconds. The approval names the selected host and the AI provider as the destination of the result. The existing debugger permission is sufficient. The Assistant still needs access to the selected web page, and rechecks its tab, URL and document identity around the capture. Current and previous tab references retain their existing scope.

The adapter sends a fixed set of protocol commands. It records a bounded sample of script fingerprints and context IDs for the top-level frame, along with request origins, resource types, status codes and an initiator location when it can link one to a recorded script. The tool excludes raw headers, bodies, paths and console data. The capture detaches and removes its listeners after use, cancellation or navigation. There are no recurring listeners, background jobs or changes to the page at idle. Inline source reads also report the script size and can hash its original text in secure contexts.

The packaged Assistant fixture exercises approval, parsed script metadata, a same-page script-initiated network request, query/path omission and detachment. It also verifies the inline source hash and existing source masking.
