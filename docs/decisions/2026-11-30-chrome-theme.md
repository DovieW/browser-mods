# Dovie’s Theme

Open Browser Mods Options, choose **Appearance & controls → Chrome theme**, and download the ZIP. Extract it to a folder and use **Load unpacked** in Chrome Extensions to select the folder containing `manifest.json`. Chrome Appearance shows the active theme and offers **Reset to default**.

Chrome treats a theme as its own data-only manifest. Browser Mods includes the ZIP as a local download and opens Chrome Extensions for installation. The download needs no Chrome permission or network request. The theme adds no scripts, listeners, storage writes from Browser Mods, or background work. [Chrome theme manifests](https://developer.chrome.com/docs/extensions/develop/ui/themes)

The theme adapts GitHub Primer's Dark Default colors to Chrome's frame, toolbar, tabs, address bar and New Tab page. The vertical tab sidebar uses a faint activation-tile pattern and “The last invention.” The New Tab wallpaper uses AI logos. [GitHub's theme palette](https://github.com/primer/github-vscode-theme)

The focused and unfocused frame share the sidebar image and its solid backing color. The theme sets a neutral inactive-frame tint because Chrome otherwise lightens the artwork when the window loses focus. [Chromium theme tint defaults](https://github.com/chromium/chromium/blob/main/chrome/browser/themes/theme_properties.cc)

After editing the theme files, rebuild the ZIP from the repository root with `(cd themes/dovies-theme && zip -X -q -FS ../dovies-theme.zip *)`. The packaged browser test compares the downloaded ZIP with the tracked theme files and verifies that the install instructions open Chrome Extensions.
