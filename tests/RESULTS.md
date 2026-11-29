# Browser verification

## Affect UI previews

Compared all 162 local components with their public Clean previews in Chrome. [Component comparison](reference-comparison.csv)

Each row records the preview URL, local file, reference stage dimensions and a screenshot comparison. The difference is the average absolute difference across RGB channels after resizing the two images to 256 × 192. Timing, demo data, font rendering and animation phase can affect the result. The metric summarizes visual differences in one desktop frame.

- Loaded all 162 local previews at 840 px in light mode and 390 px in dark mode. All 324 had rendered content and passed the startup and initial image checks.
- The browser smoke runner passed all 324 checks for duplicate IDs, broken images, empty previews and unresolved CSS templates.
- Agent Crew opened with eight agents on the checkout project. Approving the Lead request changed its activity to “Merged PR #482”. Switching to the launch-post project displayed five agents. Its 390 px layout fit without page overflow.
- The earlier gallery bookmark `#ad-tree` resolved to Agent Crew. A dark-mode HTML download reopened from disk with all eight cards present. [Checkout screenshot](agent-crew-dark.png)
- Confirmed the token input increments from 32,000 to 33,000, the segmented control responds to the arrow keys, the checkbox toggles with Space, and Save changes enters its busy state.
- Confirmed that adding and removing a local PDF updates Dropzone, the resizable divider responds to arrow keys, the displayed verification code succeeds in OTP Input, and focusing Ledger shows the finance agent in Hover Card.

The image comparison above covers the public Clean presentation before the Pro interaction update.

## Pro interaction update

The live sidebar marked 111 components as Pro. Agent Crew already had a standalone implementation. The other 110 now use a mounted DOM and local JavaScript. All Pro downloads run without the old full-stage sampled-state player. [Per-component behavior inventory](pro-interaction-coverage.csv)

The dedicated controllers support user-created values and repeatable actions. Browser checks exercised adding, renaming and moving an Agent Plan step, editing and undoing a table cell, nested folder navigation and Quick Look, changing approval duration and revoking a grant, filling the workspace form through creation, resizing a run window, delegating a task, resizing a critical-path span, inserting two steps and running the edited flow, and sending a new writing request. Timed checks covered queue capacity and pause/resume, token firing in a paused Petri net, and stopping and continuing streamed text. Additional browser checks passed for accepting one Inline Diff suggestion, rejecting the rest, undoing the bulk change, moving a Scheduled Runs chip with the keyboard, retrying a failed Dropzone transfer and removing the uploaded file. A downloaded dark Agent Finder opened offline from disk and navigated into Coder.

All 324 desktop/light and mobile/dark previews loaded with visible content, no reported startup exceptions and no broken initial images. The [interactive regression runner](pro-interactions.html) covers eight stateful behavior checks.

The inventory lists controls exercised against the public site. A blank comparison cell means the click probe found no common initial control. Comparing newly visible text is sensitive to demo timing and does not establish exact interaction parity. The current recording inventory and the latest paired comparisons are described below.


## After removing the Earlier Kit

The gallery contains one catalog of 162 components. Its eight reusable control scripts live in `scripts/controls/`. Each catalog entry has a standalone HTML file with the matching CSS and JavaScript embedded. Agent Crew still opens from the former Delegation Tree bookmark and its dark-mode download opens from disk with all eight agents.

All 324 startup checks and all 324 browser smoke checks passed at 840 px in light mode and 390 px in dark mode. A separate narrow-screen sweep opened all 162 components and activated available controls in 143 of them, with zero browser exceptions. The eight stateful checks in the [interactive regression runner](pro-interactions.html) also passed.

## Recorded transitions and paired comparisons

All 111 Pro components run without recorded control bindings, timed DOM updates, repeating recordings or sampled keyboard chart transitions. Eleven components already used independent controllers. The other 100 now have component-specific interaction logic in plain JavaScript and a paired scenario in the [browser comparison suite](compare-native.py). [Per-component results](pro-interaction-coverage.csv)

The suite checks intermediate and final states on the local standalone file and the public Clean preview. For example, it follows a Planner on the table in Agent Cursors and accepts its date edit, compares a context window before and after compaction, stops research and inspects two sources, and opens a filtered tool call's request, response and timing. The call trace scenario also inspects a rate-limited attempt and its successful retry. Other checks cover keyboard editing, undo and redo, branching, streaming output, permissions and retries.

The comparison covers the tested sequences. Sensor readings and external services use local demo data. The frame comparison below measures animation timing separately.

To repeat the paired checks, serve the gallery on port 8000 and run the following in a Python environment with Playwright installed and Google Chrome available. Pass one or more slugs for a subset.

```sh
python3 tests/compare-native.py > comparison-output.txt
python3 scripts/refresh-pro-coverage.py comparison-output.txt
```

The “Controls exercised in live comparison” column preserves the earlier exploratory click inventory. “Paired interaction scenario” reports a pass only when the local and live versions both passed the scenario. A separate exploratory run visited all 111 public Pro previews and activated up to four common controls in succession. That sweep helps locate gaps and does not count as a paired scenario pass.


## Pro animation comparisons

Measured all 111 Pro components against the public Clean previews in Chrome. The final eight-second desktop runs produced 25,337 timestamp-matched frame pairs. Averaging each component equally, mean absolute RGB difference fell from 2.54 to 1.89 on a 0–255 scale. Eighty-eight components scored lower on the second run. [Component scores and actions](pro-motion-comparison.csv) · [Individual frame measurements as compressed CSV](pro-motion-frames.csv.gz)

| Component | Before | After | What changed |
| --- | ---: | ---: | --- |
| Agent Crew | 1.81 | 0.52 | Card geometry, project timing, handoff trails, receiving-card highlights and context meters |
| Agent Cursors | 13.30 | 4.99 | Cursor activities, edit timing, graphic resizing and comment expansion |
| Inline Diff | 9.64 | 2.08 | Text collapse, line wrapping, suggestion focus and popup positioning |
| Agent Lanes | 8.34 | 1.71 | Scrolling lanes and task popovers that follow their anchors |
| Context Map | 7.45 | 2.25 | Tile order and color, chat growth and labels |
| Tool Calls Network | 6.25 | 1.95 | Timeline speed and automatic scrolling as calls arrive |
| Agent Workbench | 5.79 | 1.75 | Popover sizing and placement |
| Prompt Library | 5.60 | 1.45 | Typing sequences, field sizes and text wrapping |
| Agent Tree | 4.38 | 1.71 | Card height, grid rows and branch offsets |

**Agent Crew.** A separate 25.15-second desktop run covered checkout from initial planning through the merge request and restart. Its 750 matched frames averaged 0.64. An additional dark mobile run at a 334 × 906 px stage produced 218 matched frames averaging 1.56. The first three checkout handoffs start at 1.4, 3.0 and 4.8 seconds. The context meter takes 700 ms and the receiving-card highlight takes 950 ms. Each handoff travels along its branch in eight translucent layers. The duration is 3.25 ms per SVG unit, bounded between 380 and 728 ms. All three projects use their own task and handoff schedules. [Live and local checkout frames](agent-crew-motion.png)

The paired Agent Crew interaction check paused Lead, watched Researcher finish independently, resumed Lead, switched through the five-, six- and eight-agent projects, and approved the checkout merge. Both versions passed. The original 100 paired Pro workflow scenarios passed on both sides, including retries of transient live-page timeouts. All 162 components passed the light desktop and dark mobile startup checks and the 324 gallery smoke checks. The eight local interaction regressions passed, and a downloaded dark Agent Crew reopened from disk with all eight agents.

**How to read the scores.** Each ordinary run covers the first 8.05 seconds in light mode. The harness resets the live preview, reloads the matching standalone file and requests every second compositor frame. An elapsed-time marker in each frame allows matching within 45 ms. Each pair uses the same stage dimensions. The score averages absolute differences across the RGB channels of a 240 × 160 px image. The harness masks the 64 × 4 px timing marker. Each component has 105–243 final frame pairs. The final 95th percentile reports the score at or below which 95% of that component’s frames fell. The clock, font metrics and event timing can affect the scores.

The report includes the actual control labels activated on both sides at about one second. Empty control paths are labeled “Autoplay”. Agent Crew plays uninterrupted. The separate workflow scenarios check multi-step behavior. The frame sweep samples one opening sequence per component. Longer scenarios, additional viewports and other gestures can have different scores. The largest remaining desktop differences are in Agent Cursors, Delegate Board and Voice Session. In Agent Cursors the moving labels and their paths can still diverge during edits.

With the gallery running on port 8000, Python, Playwright, Pillow, NumPy and Google Chrome can reproduce the comparison. The exported components themselves use only HTML, CSS and JavaScript.

```sh
python3 tests/compare-motion.py --output /tmp/pro-motion --jobs 3
python3 tests/compare-motion.py --output /tmp/crew-motion --duration-ms 25150 --filmstrip /tmp/crew.png agent-crew
python3 tests/compare-motion.py --output /tmp/crew-mobile --width 390 --theme dark agent-crew
python3 tests/compare-crew.py
```
