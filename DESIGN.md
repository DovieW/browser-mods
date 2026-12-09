# Browser Mods design

Design around what the user came to do. Start with a short walkthrough from a real entry point to a recognizable result. For a screenshot, that means choosing how to capture, seeing what was captured, and knowing where to copy, save, or crop it.

## Give each surface a job

- **Toolbar popup** is for running the user's everyday actions and seeing context for the active tab. Keep their saved order. Give an unconfigured popup a useful way to get started.
- **Command palette** is for discovering and running actions by name, with keyboard navigation and predictable Back and Escape behavior. Make it clear when a result opens a setting.
- **Options** is for configuring behavior. Lead with the choices someone needs to get started. Group settings by task, put advanced controls and recovery paths with the feature they affect, and keep search and deep links working.
- **In-page panels and editors** are for completing the current task. Say what happened and make the next action clear. Keep progress, cancel, and recovery accessible when they are relevant.
- **Maintenance** is for permissions, backups, and diagnosis. Put the consequence of a change next to the control that performs it.

## Use consistent patterns

Use the shared theme, Lucide control glyphs, and existing Redact settings controls. Give each mod a flat tinted pictogram from the packaged icon set. Use the same pictogram in navigation, search results, popup items, and the mod's heading. Use one per row with its visible label and an empty image alt. Related actions share their mod's icon. Reuse section layouts, labeled fields, action placement, permission states, and outcome messages.

When choosing a web platform pattern, consult [Modern Web Guidance](https://developer.chrome.com/docs/modern-web-guidance/guides) for layout, native controls, and accessibility. For extension APIs, consult the [Chrome extension guidance](https://developer.chrome.com/docs/extensions/ai/build-with-ai). Check compatibility with the Chrome versions Browser Mods supports and verify the interaction in the packaged extension.

Ask for optional access where a user can see what they get from granting it. Provide a clear way to recover when access is declined or revoked. State whether the operation succeeded, what it changed, and whether the user needs to act. Routine success can be implicit when the result is visible.

## Validate the experience

1. Before implementation, describe the common task, where it begins, what success looks like, and what happens on first use, repeat use, and failure.
2. In the packaged extension, walk through the affected task from its actual entry point with realistic states. Include keyboard navigation, focus, and recovery where relevant. Test that the user reaches the outcome and receives feedback.
3. Inspect what Chrome renders at ordinary desktop and narrow widths. Check hierarchy, wrapping, spacing, focus, and the location of actions and feedback. Capture screenshots for changed surfaces with the [UI review gallery](docs/development.md#review-ui-changes). Add targeted layout assertions where a specific regression can be detected reliably.
4. Keep the repository's functional, performance, and packaging checks. For a cross-app pass, record which workflows were reviewed, which changed, and which need further design work.

[Current interaction and synchronization contract](docs/ui-interaction.md)
