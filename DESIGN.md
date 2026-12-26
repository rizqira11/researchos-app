# ResearchOS Design Direction

Apple Liquid Glass (iOS 26 and macOS 26) for a personal research workspace.

- **Glass is for controls that float:** sidebar, top bar, dock, sheets. `Refraction` bends the page at the rim in Chromium; other browsers keep the CSS blur.
- **Content is not glass:** plain grouped cards (`.panel`, 26px corners). Never add backdrop-filter to a panel, because pages render position:fixed modals inside panels.
- **Wallpaper** (`src/app/wallpaper-*.svg`) carries the colour. Glass needs shapes behind it.
- **One accent:** system blue, for the main action, links and selection. Dashboard icons use one colour per kind.
- **Type:** San Francisco on Apple devices, Inter elsewhere. JetBrains Mono for research IDs, ISSNs and DOIs only.
- **Shape:** capsule controls, circular icon buttons, one segmented control style.
- **Signature:** the phone dock. A lens slides between tabs, Add is a separate button, and the dock shrinks on scroll down.
- **Access:** reduced transparency, increased contrast and reduced motion each have a fallback. Keep text at 4.5:1 or better over the wallpaper.
