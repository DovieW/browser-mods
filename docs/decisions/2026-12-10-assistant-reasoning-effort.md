# Assistant reasoning effort

Provider settings label service tier and reasoning effort as defaults. The task model uses them on shared AI calls. The Assistant composer can follow either default or choose its own setting. Its reasoning effort is saved on the device for the current Browser Mods profile, like its service tier. Compatibility requests and tool continuations use the selected effort. A paused approval keeps the effort that started the turn when it resumes.

The picker uses the shared Select component. It needs no new dependencies, permissions, or background jobs. The sidebar reads it with the other local preferences and uses the same storage listener as the service tier. Existing profiles inherit the configured default until a user selects an override.

The packaged fixtures cover task settings, the Assistant's request payload, persistence across sidebar reload, and continuing a paused approval. The sidebar was checked at 320 px. In the IdeaPad packaged popup benchmark across 15 opens per build, warm median was 132.1 ms before and 135.9 ms after. Warm p95 was 178.4 ms before and 190.0 ms after. The comparator flagged no metric for review.
