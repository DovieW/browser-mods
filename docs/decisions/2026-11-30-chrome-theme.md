# GitHub Dark Default Chrome theme

Open Browser Mods Options, choose **Appearance & controls → Chrome theme**, and download the ZIP. Extract it and load the included folder through Chrome Extensions. Chrome Appearance shows the active theme and offers **Reset to default**.

Chrome treats a theme as its own data-only manifest. Browser Mods includes the ZIP as a local download and opens Chrome Extensions for installation. The download needs no Chrome permission or network request. The theme adds no scripts, listeners, storage writes from Browser Mods, or background work. [Chrome theme manifests](https://developer.chrome.com/docs/extensions/develop/ui/themes)

The theme adapts GitHub Primer's Dark Default colors to Chrome's frame, toolbar, tabs, address bar and new tab page. [GitHub's theme palette](https://github.com/primer/github-vscode-theme)

After editing the theme manifest, rebuild the ZIP from the `themes` directory with `zip -X -q -FS github-dark-default.zip github-dark-default/manifest.json`. The packaged browser test compares the downloaded ZIP with the tracked manifest and verifies that the install instructions open Chrome Extensions.
