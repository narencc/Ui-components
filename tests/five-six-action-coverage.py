"""Compare additional workflows for the five/six-action coverage cohort."""
import argparse
import asyncio
import importlib.util
import re
from pathlib import Path
from playwright.async_api import expect

spec = importlib.util.spec_from_file_location('coverage_runner', Path(__file__).with_name('sparse-action-coverage.py'))
runner = importlib.util.module_from_spec(spec)
spec.loader.exec_module(runner)

async def button(d):
    await d.click('Copy link')
    await expect(d.root.get_by_text('Copied',exact=True).first).to_be_visible()
    await d.click('Upload file')
    await expect(d.root).to_contain_text(re.compile('Uploaded|complete',re.I), timeout=5000)
    await expect(d.button('Upload file')).to_be_enabled(timeout=6000)
    await expect(d.button('Disabled')).to_be_disabled()

async def critical(d):
    span=d.root.locator('[aria-label^="plan,"]').first
    for key in ['ArrowRight','Shift+ArrowRight','Shift+ArrowRight','ArrowLeft']:
        await span.press(key)
    await expect(span).to_have_attribute('aria-label',re.compile('was'))
    await d.click('Reset')
    await expect(span).not_to_have_attribute('aria-label',re.compile('was'))

async def data_table(d):
    cell=d.root.locator('tbody td[data-type=title]').first
    original=await cell.inner_text()
    editor=cell.locator('input')
    for key, value in [('Escape','Discard edit'),('Enter','Design tools')]:
        await cell.dblclick()
        await editor.fill(value)
        await editor.press(key)
        await expect(cell).to_have_text(original.strip() if key=='Escape' else value)
    await d.click('Undo')
    await expect(cell).to_have_text(original.strip())
    await d.click('Redo')
    await expect(cell).to_have_text('Design tools')
    rows=d.root.locator('tbody tr')
    count=await rows.count()
    await d.click('Add row')
    await expect(rows).to_have_count(count+1)

async def icon(d):
    for name in ['Pinned runs only','Good answer']:
        b=d.button(name)
        before=await b.get_attribute('aria-pressed')
        await d.activate(b)
        await expect(b).not_to_have_attribute('aria-pressed',before)
        await d.activate(b)
        await expect(b).to_have_attribute('aria-pressed',before)
    await d.click('Copy')
    await expect(d.button('Copied')).to_be_visible()
    await expect(d.button('Regenerate')).to_be_disabled()

async def diff(d):
    changes=d.part('ui-dfc__chg')
    await d.activate(changes.first)
    await changes.first.press('y')
    await expect(d.part('ui-dfc__num')).to_have_text('3')
    await changes.nth(1).focus()
    await changes.nth(1).press('n')
    await expect(d.part('ui-dfc__num')).to_have_text('2')
    await d.click('Accept all')
    await d.click('Undo')
    await expect(d.button('Reject all')).to_be_visible()
    await d.click('Reject all')
    await expect(d.button('Undo')).to_be_visible()

async def message(d):
    await d.click('Regenerate response')
    previous=d.button('Previous version')
    await expect(previous).to_be_enabled()
    await d.activate(previous)
    await expect(d.part('ui-mac__count')).to_have_attribute('aria-label','Version 1 of 2')
    await d.click('Next version')
    await expect(d.part('ui-mac__count')).to_have_attribute('aria-label','Version 2 of 2')
    if await d.button('Bad response').get_attribute('aria-pressed')=='true':
        await d.click('Bad response')
    await d.click('Bad response')
    await d.click('Other')
    await d.root.get_by_role('textbox').fill('Please include measurements')
    await d.click('Send')
    await expect(d.root).to_contain_text('Thanks')
    await d.click('Read aloud')
    await d.click('Stop reading')
    await d.click('Good response')
    await expect(d.button('Good response')).to_have_attribute('aria-pressed','true')

async def petri(d):
    await d.click('Reset')
    await d.click('Pause')
    node=d.root.locator('[data-step=build-api]').first
    await d.activate(node)
    dialog=d.root.get_by_role('dialog')
    await expect(dialog).to_contain_text('API ready')
    fire=d.button('Fire')
    if await fire.is_enabled(): await d.activate(fire)
    else: await node.press('Escape')
    await d.click('Reset')
    release=d.root.locator('[data-step=release]').first
    await release.scroll_into_view_if_needed()
    await d.activate(release)
    await expect(dialog).to_contain_text('Release')
    if await fire.count(): await expect(fire).to_be_disabled()

async def profile(d):
    items=d.root.get_by_role('menuitem')
    await items.first.focus()
    for key,index in [('End',-1),('Home',0),('ArrowDown',1)]:
        await d.page.keyboard.press(key)
        await expect(items.nth(index)).to_be_focused()
    for item in await items.all(): await d.activate(item)
    await expect(d.root).to_contain_text('Next: Add a profile photo')

async def progress(d):
    boxes=d.root.get_by_role('checkbox')
    for b in await boxes.all():
        if await b.get_attribute('aria-checked')!='true': await d.activate(b)
    await expect(d.root.get_by_role('progressbar')).to_have_attribute('aria-valuenow','5')
    for b in [boxes.nth(1), boxes.last]: await d.activate(b)
    await expect(d.root.get_by_role('progressbar')).to_have_attribute('aria-valuenow','3')

async def segmented(d):
    options=d.part('ui-segc__opt')
    for i in [2,6,8]:
        b=options.nth(i)
        await d.activate(b)
        await expect(b).to_have_attribute('data-active',re.compile('.*'))
    await options.nth(8).press('ArrowLeft')
    await expect(options.nth(7)).to_have_attribute('data-active',re.compile('.*'))
    await expect(options.nth(2)).to_have_attribute('data-active',re.compile('.*'))

async def tips(d):
    tips=d.part('ui-tpc__tip')
    for row in await tips.all():
        await d.activate(row.get_by_role('button'))
        await expect(row.get_by_role('status')).to_be_visible()
    await expect(d.root).to_contain_text('9/9 done')
    await d.click('Close')

async def toggle(d):
    options=d.part('ui-tglc__item')
    expected=None
    for i in [1,4,5,8,10,10]:
        b=options.nth(i)
        attr='aria-checked' if await b.get_attribute('role')=='radio' else 'aria-pressed'
        before=await b.get_attribute(attr)
        await d.activate(b)
        await expect(b).not_to_have_attribute(attr,before)
        if i==4: expected=await b.get_attribute(attr)
    await expect(options.nth(4)).to_have_attribute('aria-pressed',expected)

async def tree(d):
    for name in ['runs','runs/418','runs/418/charts','runs/418/charts/revenue','knowledge','knowledge/pricing','memory']:
        item=d.root.locator('[data-id="'+name+'"]')
        await d.activate(item.locator(':scope > div').first)
        if await item.get_attribute('aria-expanded') is not None: await expect(item).to_have_attribute('aria-expanded','true')
    await expect(d.root.get_by_text('Empty',exact=True)).to_be_visible()
    await expect(d.root.locator('[data-id="runs/409"]')).to_have_attribute('aria-disabled','true')
    await d.page.keyboard.press('End')
    await expect(d.root.locator('[data-id=readme]')).to_be_focused()

NEW={'button':button,'critical-path':critical,'data-table':data_table,'icon-button':icon,'inline-diff':diff,
     'message-actions':message,'petri-net':petri,'profile-menu':profile,'progress-tracker':progress,
     'segmented-control':segmented,'tips-panel':tips,'toggle-group':toggle,'tree-view':tree}

COHORT = '''agent-findings agent-flame-graph agent-inbox agent-loop agent-monitor agent-org-chart agent-recap agent-sequence agent-state-machine agent-workbench approval-gates away-summary button cited-answer collaboration-stream combobox command-menu comments-panel commit-trail context-window critical-path data-table date-range-picker decision-card delegate-board flow-builder guardrail-funnel handoff-relay icon-button inline-diff integration-picker judge-bracket memory-graph memory-panel message-actions model-picker model-router model-usage permission-request petri-net profile-menu progress-tracker rate-limit-planner review-center root-cause-tree run-controls running-now scheduled-runs segmented-control setup-guide stat-card tips-panel toggle-group tool-calls-network tree-view voice-session'''.split()
SCENARIOS={slug: NEW.get(slug) or runner.native.SCENARIOS[slug] for slug in COHORT}

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('slugs',nargs='*')
    parser.add_argument('--widths',type=int,nargs='+',default=[390,1440])
    parser.add_argument('--source',choices=['gallery','live','both'],default='both')
    parser.add_argument('--jobs',type=int,default=4)
    raise SystemExit(asyncio.run(runner.run(parser.parse_args(),SCENARIOS)))
