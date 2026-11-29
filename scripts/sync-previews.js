// Synchronize editable styles and behavior with standalone downloads.
// Usage: node scripts/sync-previews.js [component-slug ...]
const fs = require('node:fs');
const path = require('node:path');
process.chdir(path.join(__dirname, '..'));
const read = file => fs.readFileSync(file, 'utf8');
const controls = new Set(['button','checkbox','switch','number-input','toggle-group','segmented-control','text-field','text-area','resizable','otp-input']);
const slugs = process.argv.slice(2);
if (!slugs.length) slugs.push(...fs.readdirSync('previews').filter(f => f.endsWith('.html')).map(f => f.slice(0,-5)));

for (const slug of slugs) {
  if (!/^[a-z0-9-]+$/.test(slug)) throw new Error('Unexpected component name');
  const base = 'previews/' + slug;
  let html = read(base + '.html');
  let js;
  if (html.includes('id="pro-model"')) {
    const marker = '/* Shared Pro interaction styles */';
    const css = read(base + '.css');
    if (css.includes(marker)) {
      fs.writeFileSync(base + '.css', css.slice(0,css.indexOf(marker)) + marker + '\n' + read('scripts/pro/interaction.css'));
    }
    const controllers = {
      'data-table':'editors', 'agent-plan':'plan', 'agent-finder':'finder',
      'inline-diff':'inline-diff', 'scheduled-runs':'scheduling', 'dropzone':'dropzone', 'flow-builder':'flow', 'agent-queue':'queue', 'response-stream':'stream', 'petri-net':'petri', 'critical-path':'critical-path', 'stepper-form':'stepper'
    };
    const nativeFile = 'native/' + (['cost-waterfall','trace-waterfall'].includes(slug) ? 'waterfall' : ['trend-chart','stat-card'].includes(slug) ? 'trends' : slug);
    const cursor = ['latency-range','token-budget','tool-activity'].includes(slug);
    const modules = fs.existsSync('scripts/pro/' + nativeFile + '.js')
      ? ['native/dom', ...(['chat-composer','decision-card'].includes(slug) ? ['native/composer'] : []), ...(['agent-sequence','handoff-swimlanes','agent-org-chart','agent-workbench','agent-state-machine','agent-loop','agent-graph','agent-metro-map','handoff-relay','memory-graph','token-flow'].includes(slug) ? ['native/diagram-dialog'] : []), ...(cursor ? ['native/chart-cursor'] : []), ...(['combobox','command-menu','integration-picker'].includes(slug) ? ['native/options'] : []), nativeFile, 'runtime']
      : [controllers[slug], 'controls', 'runtime'].filter(Boolean);
    js = modules.map(name => read('scripts/pro/' + name + '.js')).join('\n');
    if (['billing-schedule','agent-fleet'].includes(slug)) js = read('scripts/controls/popup-layout.js') + '\n' + js;
    fs.writeFileSync(base + '.js', js);
  } else if (slug === 'agent-crew') {
    js = read(base + '.js');
    html = html.replace(/<main class="component-demo">[\s\S]*?<\/main>/, () =>
      '<main class="component-demo">' + read('scripts/crew/layout.html') + '</main>');
  } else {
    js = read('scripts/preview-player.js');
    if (['kbd','skeleton'].includes(slug)) {
      js = js.replace('if (!target) return;', "if (!target || target.getAttribute('aria-pressed') === 'true') return;");
    }
    if (slug === 'tool-call-card') {
      const demo = read('scripts/controls/' + slug + '.js');
      js = js.replace(/\}\)\(\);\s*$/, () => demo + '\n})();\n');
    }
    const popupModule = {
      'breadcrumb':'breadcrumb', 'color-picker':'color-picker', 'dropdown-menu':'action-menus',
      'date-picker':'calendar', 'select':'field-options', 'time-picker':'field-options', 'context-menu':'action-menus', 'popover':'schedule-popover', 'tooltip':'toolbar-tooltip'
    }[slug];
    if (popupModule) {
      js = js.replace("  stage.addEventListener('click',activate);\n", '');
      js = js.replace(/\}\)\(\);\s*$/, () => read('scripts/controls/' + popupModule + '.js') + '\n})();\n');
      js = read('scripts/controls/popup-layout.js') + '\n' + read('scripts/controls/popup-session.js') + '\n' + js;
    }
    if (['message-actions','profile-menu','tips-panel','progress-tracker','icon-button','tree-view','card','email-draft','rating','tag-input','notification-stack','reaction-bar','pagination','decision-inbox','comment-thread','code-block','form-field','scroll-area','spinner','thinking-loader'].includes(slug)) {
      const helpers = ['code-block','scroll-area'].includes(slug) ? ['scroll-keys'] : [];
      js = [...helpers,slug,'mount-demo'].map(name => read('scripts/controls/' + name + '.js')).join('\n');
    }
    if (slug === 'dialog') {
      js = js.replace("  stage.addEventListener('click',activate);\n", '');
      js = js.replace(/\}\)\(\);\s*$/, () => read('scripts/controls/agent-dialog.js') + '\n})();\n');
    }
    if (controls.has(slug)) {
      const behavior = slug === 'switch' ? '' : read('scripts/controls/' + slug + '.js')
        .replace('document.querySelector(".component-demo")','stage.firstElementChild')
        .replaceAll('424242', slug === 'otp-input' ? '482913' : '424242');
      const notice = '/* Vanilla control portions from the public Affect UI components.\n' +
        read('LICENSE-components.txt').split('MIT License')[1] + '\n*/\n';
      js = notice + read('scripts/preview-inputs.js') + '\n' +
        js.replace('state = next;', () => 'state = next;\n    prepareInputs(stage,' + JSON.stringify(slug) + ');\n' + behavior)
          .replace("stage.addEventListener('click',activate);", '');
    }
    fs.writeFileSync(base + '.js', js);
  }
  // The first style embeds Inter. The second holds this component's CSS.
  html = html.replace(/<\/style><style>[\s\S]*?<\/style>/, () => '</style><style>' + read(base + '.css') + '</style>');
  html = html.replace(/\n<script>[\s\S]*?<\/script><\/body>/, () => '\n<script>' + js + '</script></body>');
  fs.writeFileSync(base + '.html', html);
}
