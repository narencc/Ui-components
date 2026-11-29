# UI Components

Open **index.html** in a current browser to browse all 162 interactive components offline. Search by name, switch between desktop and mobile widths, or open the Code tab to copy HTML, CSS or JavaScript. Download HTML saves the selected component as a standalone file.

## Editing

The individual HTML, CSS and JavaScript files are in `previews/`. Edit component behavior in `scripts/pro/native/` for native Pro previews, or the relevant shared controller in `scripts/`. Agent Crew uses `scripts/crew/layout.html` and `previews/agent-crew.js`.

After editing a component, regenerate its standalone file, then rebuild the all-in-one gallery. For example:

```sh
node scripts/sync-previews.js voice-session
node scripts/build-gallery.js
```

The editable gallery shell is in `scripts/gallery.html`. Navigation, styles and component metadata are in `assets/`. Browser checks live in `tests/`.

The public Clean previews on [Affect UI](https://www.affectui.com/components/) provided the visual references. Licenses are included for the project, the ported controls and the Inter font.
