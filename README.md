# UI Components

Open **index.html** in a current browser to browse all 162 interactive components offline. Search by name, switch between desktop and mobile widths, or open the Code tab to copy HTML, CSS or JavaScript. Download HTML saves the selected component as a standalone file.

## Use a component in another project

1. In the destination project, create a `references/` folder and copy this repository’s [index.html](./index.html) into it as `ui-gallery.html`. That one file contains all 162 components and works offline.
2. Open `references/ui-gallery.html` in a browser, search for the component, and select it. Copy the part of the address after `#`. For example, Agent Crew is `#agent-crew`, so `references/ui-gallery.html#agent-crew` opens its preview directly.
3. Open the destination project in Claude Code or Codex. Paste the prompt below, replacing `<slug>` and `<destination>` with the component’s slug and the page, route, or file where it belongs.

### Reusable prompt

```text
Implement the component at references/ui-gallery.html#<slug> in <destination>.

Open the gallery at that fragment and use Code → Standalone HTML to get the
component’s source. If you are working from the file without a browser, read
the gallery-data JSON from the HTML, base64-decode and gunzip the selected
components[slug].data entry, then replace every fontMarker with the bundle’s
font value to recover the standalone HTML.

Integrate the component using this project’s file structure and conventions.
Keep its HTML, CSS, and JavaScript self-contained, scope its styles to the
component, and bring over only the assets and behavior it needs.

Compare the result with the gallery at desktop and mobile widths. Exercise
the available controls, including keyboard and touch interactions where
applicable. Check that expanded content stays visible and that animations
match the preview. Report which files changed and what you verified.
```

For example, use `agent-crew` for `<slug>` and “the Activity tab on the dashboard” for `<destination>`.

**When sharing just one component**, choose **Download HTML** in the gallery. Save the exported file in the destination project’s `references/` folder and point the prompt directly at that file. It already contains the component’s markup, styles, and scripts.

## Editing

The individual HTML, CSS and JavaScript files are in `previews/`. Edit component behavior in `scripts/pro/native/` for native Pro previews, or the relevant shared controller in `scripts/`. Agent Crew uses `scripts/crew/layout.html` and `previews/agent-crew.js`.

After editing a component, regenerate its standalone file, then rebuild the all-in-one gallery. For example:

```sh
node scripts/sync-previews.js voice-session
node scripts/build-gallery.js
```

The editable gallery shell is in `scripts/gallery.html`. Navigation, styles and component metadata are in `assets/`. Browser checks live in `tests/`.

The public Clean previews on [Affect UI](https://www.affectui.com/components/) provided the visual references. Licenses are included for the project, the ported controls and the Inter font.
