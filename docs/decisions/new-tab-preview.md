# New Tab preview

Run `BROWSER_MODS_NEW_TAB_PREVIEW=1 npm run build` and load `.output/new-tab-preview/chrome-mv3` in an isolated Chrome profile. The standard build omits the entrypoint and continues to use Chrome’s normal New Tab. Browser Mods does not change the search provider. Chrome keeps initial focus in the omnibox.

Chrome owns the attribution footer displayed around New Tab overrides. Hide it using Chrome’s **Show footer on New tab page** setting or launch the isolated preview with `--disable-features=NtpFooter`. [Chrome New Tab settings](https://support.google.com/chrome/answer/11032183?hl=en)

The page uses local artwork, two daily quote fixtures and static product links. The only idle timer is the next local midnight while the page is visible. The color pass animates one small layer once and stops when the tab is hidden or reduced motion is enabled. The native Chrome theme owns the sidebar. The heading uses the official ChatGPT wordmark and Blossom lockup as an identifier for the prompt destination. [ChatGPT product site](https://chatgpt.com/overview/) · [Quote candidates](../new-tab-quotes.md)

Each explicit send requests optional ChatGPT site access if needed, opens a fresh tab and runs the composer handoff in its top frame. The browser session provides authentication. A successful send clears the source draft. Failure preserves the source draft and offers a manual handoff. An uncertain result requires a separate action to re-enable Send. Requests support PNG and JPEG files, up to three files and 12 MB combined. Prompts and attachments remain in memory, with no persistence or logging by the extension. The preview keeps existing New Tab pages out of implicit tab cleanup so drafts remain available.

Run `node tests/new-tab-browser.cjs` after a preview build to check the packaged extension against a local synthetic composer. It covers text-only, image-only and combined sends, sign-in redirects, upload errors and uncertain submission results. The fixture cannot establish production site compatibility. Before releasing, confirm text and image sending with the signed-in ChatGPT composer.

On the IdeaPad, Chrome for Testing measured a median first contentful paint of 238 ms for the standard New Tab and 112 ms for the preview across six warm, headless navigations each. Both runs used the same theme and 1440 × 900 viewport in separate disposable profiles. A foreground preview confirmed zero HTTPS resource requests on entry and zero running animations after the color pass. The standard build omits the preview entrypoint and its artwork.
