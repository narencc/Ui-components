# Vanilla UI components

Open the gallery on a local server.

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

[Open the gallery](http://127.0.0.1:8000/) or [open Agent Crew in dark mode](http://127.0.0.1:8000/?theme=dark#agent-crew). Standalone HTML files also open directly from disk. The gallery uses the local server to load source for viewing, copying and downloading.

## Gallery

**Affect UI** contains 162 vanilla HTML, CSS and JavaScript recreations from the public Clean previews. Each gallery entry links to its live reference and offers a standalone HTML download. Each document includes its markup, styling, script and font. A build step is optional. [Affect UI component index](https://www.affectui.com/components/)

**Agent Crew** opens on the checkout example shown in the supplied screenshot. The checkout timeline starts on mount. Select an agent to inspect its work, choose another project, or approve Lead’s merge request when it arrives. Reset restarts the selected project. The former Delegation Tree bookmark, `#ad-tree`, also opens Agent Crew.

## Editing a preview

- **Agent Crew** uses `scripts/crew/layout.html`, `previews/agent-crew.css` and `previews/agent-crew.js`. Project data is in the standalone document's `crew-data` script.
- **Pro previews** use the native controllers and DOM update runtime in `scripts/pro/`. Each standalone document embeds its component data in `pro-model`. The runtime mounts a theme and layout once, updates individual elements on interaction and runs local animation cues. Component-specific controllers implement behaviors such as editing a table, navigating files and scheduling jobs.
- **Other references** store their editable markup in HTML templates in `previews/<slug>.html` and their styles in `previews/<slug>.css`. Their shared runtime is `scripts/preview-player.js`. Selected form controls also use `scripts/preview-inputs.js` and their behavior from `scripts/controls/<slug>.js`.
- After changing CSS or shared behavior, run `node scripts/sync-previews.js <slug>` to update the standalone document and its gallery source. Omit the slug to synchronize all previews.

The public Clean previews provided the visual and behavioral references for Pro. The gallery and downloaded HTML run locally in vanilla JavaScript. Uploads, approvals, messages and workspace creation operate on local demo state.

All 111 Pro previews run on local interaction logic. The 100 components converted from recorded transitions have a paired browser scenario that exercises the same workflow in the standalone file and on Affect UI. The [Pro coverage report](tests/pro-interaction-coverage.csv) lists the result for each component. Most controllers live in `scripts/pro/native/`. Flow Builder and Scheduled Runs use `scripts/pro/flow.js` and `scripts/pro/scheduling.js`.

## Verification

The component comparison and browser checks are recorded in [the results](tests/RESULTS.md). Open [the smoke runner](http://127.0.0.1:8000/tests/smoke.html) to load every current reference in desktop/light and mobile/dark configurations. The [Pro interaction runner](http://127.0.0.1:8000/tests/pro-interactions.html) exercises editing, keyboard controls, pause/resume, folder history and manual transitions.

The [Pro animation comparison](tests/pro-motion-comparison.csv) covers all 111 public Clean previews. The [verification notes](tests/RESULTS.md#pro-animation-comparisons) include the frame-matching method, Agent Crew’s full checkout comparison and commands to repeat the checks.
