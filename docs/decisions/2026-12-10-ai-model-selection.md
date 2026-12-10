# AI provider model selection

Under **Maintenance → AI provider**, add model IDs to the current provider and choose one as the task model. The existing configured model becomes the initial task model on upgrade. Page Scripts and other shared AI requests continue to read that task setting. Saved model lists follow the provider and its API base within the settings profile.

AI Assistant defaults to the task model. Choosing a specific model in the sidebar saves that choice on the current device, scoped to the settings profile and provider. The selection takes effect for the next message, including if a saved conversation is already open. Compatibility is checked for the model used. A paused turn keeps its original model when resumed, provided that model remains configured. The selected assistant model never changes the task model in Options.

This uses the extension's existing settings and conversation adapters, shared shadcn Select and Input components, and normal chat lifecycle. It adds no permissions, polling or requests when adding and selecting models. The sidebar reads the preference with its other local settings and releases the preference listener when closed.

## Verification

Packaged browser fixtures verified that Page Scripts uses the chosen task model, saved model lists survive changing providers, and the sidebar uses its own choice in the actual Responses payload. Reloading the sidebar retained the choice. A paused approval resumed with its original model even after the sidebar selection changed. A following turn in the same chat used the new choice. The settings and sidebar were inspected in Chromium, including the assistant at 320 px.

On the IdeaPad, the packaged popup benchmark with 15 opens per version compared 0.12.26 to 0.12.27. Warm median was 35.8 ms before and 37.7 ms after, while warm p95 was 44.0 ms before and 43.3 ms after. The benchmark comparator flagged no metric for review.
