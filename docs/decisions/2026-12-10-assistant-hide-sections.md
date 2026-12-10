# Hide page sections from the Assistant

The Assistant can find ordinary visible sections with stable, unique HTML IDs. It uses the existing element references and can outline a candidate through the existing highlight tool. The approval preview names the section, exact page address and editing profile. After approval, the rule appears under Page rules and applies after reload. Removing or disabling it uses the existing Page rules controls.

The Assistant sends the selected reference through its direct tool approval flow. The Page Rules worker accepts the save only from a real Assistant side panel, uses the shared Page Rules mutation queue, and checks site access, document identity and the active profile. The worker constructs the selector from a supported tag and HTML ID. Form controls, dialogs and alerts are excluded as cosmetic targets. The rule changes display with the existing stylesheet. Source HTML and script execution are unaffected.

The rule stores its exact page address and guarded selector in the selected Browser Mods profile. The feature accepts pages without query parameters and excludes private tabs. It introduces no dependencies, permissions, new page observers or background timers. Discovery is on demand in the authorized tab. Saved rules use the same startup, permission reconciliation and teardown paths as other Hide element rules.

The packaged browser fixture exercised element discovery, refusal of an ordinary extension tab, declining and approving the rule, appearance after reload, exact URL scope and continued inline script execution. The approval card was inspected at 360 px. This used a deterministic provider fixture.

On the IdeaPad with Chromium 153, the packaged popup benchmark compared 15 opens per build. The warm median went from 117.3 ms in 0.12.29 to 122.1 ms in 0.12.30. Warm p95 went from 140.0 ms to 158.0 ms. The comparator flagged no metric for review.
