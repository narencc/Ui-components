"""Follow up the seven/eight-action entries in expanded-layout-comparison.csv."""
import argparse
import asyncio
import importlib.util
import re
from pathlib import Path
from playwright.async_api import expect

spec = importlib.util.spec_from_file_location('coverage_runner', Path(__file__).with_name('sparse-action-coverage.py'))
runner = importlib.util.module_from_spec(spec)
spec.loader.exec_module(runner)


async def select(d):
    team, model, zone = await d.part('ui-selc__trigger').all()
    panel = d.root.get_by_role('listbox')
    await team.press('f')
    await expect(team).to_contain_text('Founder')
    await team.press('Space')
    await expect(panel).to_be_visible()
    await team.press('Home')
    await team.press('Escape')
    await expect(team).to_contain_text('Founder')

    await d.activate(model)
    disabled = panel.get_by_role('option', name=re.compile('Your own model'))
    await expect(disabled).to_have_attribute('aria-disabled', 'true')
    await model.press('End')
    await model.press('ArrowDown')
    await model.press('Enter')
    await expect(model).to_contain_text('Claude Haiku')
    await d.activate(zone)
    await zone.press('PageDown')
    last = panel.get_by_role('option', name=re.compile('Sydney'))
    await expect(last).to_be_in_viewport()
    # A keyboard-active option must also fit inside the list's scrollport.
    assert await last.evaluate("""e=>{const b=e.getBoundingClientRect(),p=e.closest('[role=listbox]').getBoundingClientRect();return b.top>=p.top-1 && b.bottom<=p.bottom+1}""")
    await zone.press('Enter')
    await expect(zone).to_contain_text('Sydney')
    await d.activate(zone)
    await zone.press('PageUp')
    await zone.press_sequentially('india')
    await zone.press('Enter')
    await expect(zone).to_contain_text('Mumbai')
    await d.activate(zone)
    await zone.press('Tab')
    await expect(panel).to_have_count(0)
    await d.activate(zone)
    bottom = panel.get_by_role('option', name=re.compile('Sydney'))
    await bottom.scroll_into_view_if_needed()
    await d.activate(bottom)
    await expect(zone).to_contain_text('Sydney')
    await expect(model).to_contain_text('Claude Haiku')


async def billing(d):
    date = d.part('ui-bsc__input')
    await d.activate(date)
    await d.click('Next month')
    await d.click('Previous month')
    await d.click('Next month')
    await d.activate(d.button('Sunday, 15 February 2026'))
    await expect(date).to_contain_text('15 Feb 2026')
    await d.activate(date)
    await d.click('Next month')
    await d.page.keyboard.press('Escape')
    await expect(date).to_contain_text('15 Feb 2026')

    total = d.part('ui-bsc__total').last
    await d.click('Remove Set-up fee')
    await expect(total).to_contain_text('$0.00')
    await expect(d.root).to_contain_text('No products yet')
    await d.click('Add product')
    await d.activate(d.root.get_by_role('option', name=re.compile('Extra seats')))
    await d.activate(d.part('ui-bsc__select'))
    await d.activate(d.root.get_by_role('option', name='3 months', exact=True))
    await expect(total).to_contain_text('$720.00')
    await d.click('Add product')
    await d.activate(d.root.get_by_role('option', name=re.compile('Onboarding workshop')))
    await expect(total).to_contain_text('$2,220.00')
    await d.click('Add discount')
    await d.click('Add minimum')
    await expect(total).to_contain_text('$10,000.00')
    await d.bounds(d.part('ui-bsc__total').first)
    await d.bounds(total)
    await d.click('Remove Minimum commitment')
    await expect(total).to_contain_text('$1,998.00')
    await d.click('Remove Onboarding workshop')
    await expect(total).to_contain_text('$648.00')
    for product in ['Premium support','Set-up fee','Platform licence','Onboarding workshop']:
        await d.click('Add product')
        option = d.root.get_by_role('option', name=re.compile(product))
        await option.scroll_into_view_if_needed()
        await d.activate(option)
    await d.click('Add minimum')
    for button in await d.root.get_by_role('button',name=re.compile('^Remove ')).all():
        await button.scroll_into_view_if_needed()
        await d.bounds(button)
    await d.bounds(total)
    for product in ['Premium support','Platform licence','Extra seats (10)','Set-up fee','Onboarding workshop','Minimum commitment','Discount']:
        await d.activate(d.button('Remove '+product))
    await expect(total).to_contain_text('$0.00')
    await expect(d.root).to_contain_text('No products yet')
    await d.click('Add minimum')
    await d.click('Add discount')
    await d.click('Add product')
    await d.activate(d.root.get_by_role('option',name=re.compile('Premium support')))
    await expect(d.root.locator('[data-kind] button[aria-label^="Remove "]')).to_have_count(3)
    assert await d.root.locator('[data-kind] button[aria-label^="Remove "]').evaluate_all(
        'buttons=>buttons.map(b=>b.ariaLabel)') == ['Remove Premium support','Remove Minimum commitment','Remove Discount']


async def reasoning(d):
    models = d.part('ui-rsc__model-btn')
    steps, sources = d.part('ui-rsc__toggle'), d.part('ui-rsc__sources')
    await d.activate(models.last)
    await d.activate(steps)
    await expect(d.part('ui-rsc__label')).to_have_text('Reasoned for', timeout=15000)
    rows = d.part('ui-rsc__steps').first.locator('.ui-rsc__step' if d.live else '[data-part~="ui-rsc__step"]')
    async def check_rows(count):
        visible = rows.locator('visible=true')
        await expect(visible).to_have_count(count)
        for row in await visible.all():
            await d.bounds(row)
            for part in ['step-label','step-time']:
                await d.bounds(row.locator('.ui-rsc__'+part if d.live else '[data-part~="ui-rsc__'+part+'"]'))
    await check_rows(6)
    segments = d.part('ui-rsc__seg')
    for label,dimmed in [('Code',5),('Test',4),('Search',4),('Search',3)]:
        await d.activate(d.part('ui-rsc__kind').filter(has_text=label))
        if not d.mobile and dimmed==3: await d.part('ui-rsc__title').hover()
        await expect(segments.locator('xpath=self::*[@data-dim]')).to_have_count(dimmed)
        await check_rows(6)
    if not d.mobile:
        await models.nth(1).hover()
        await expect(segments.locator('xpath=self::*[@data-dim]')).to_have_count(5)
        await d.part('ui-rsc__title').hover()
        await expect(segments.locator('xpath=self::*[@data-dim]')).to_have_count(3)
    await d.activate(sources)
    await expect(steps).to_have_attribute('aria-expanded','false')
    await expect(models.last).to_have_attribute('aria-expanded','true')
    for row in await d.part('ui-rsc__src').all(): await d.bounds(row)
    for model in [models.first,models.nth(1),models.last]:
        await d.activate(model)
        await expect(model).to_have_attribute('aria-expanded','true')
        panel=d.root.locator('[id="'+await model.get_attribute('aria-controls')+'"]')
        await d.bounds(panel.get_by_text(re.compile('Picked for')).first)
        await expect(sources).to_have_attribute('aria-expanded','true')
    await d.activate(models.last)
    await d.activate(sources)
    await expect(sources).to_have_attribute('aria-expanded','false')


SCENARIOS={'select':select,'billing-schedule':billing,'reasoning-summary':reasoning}
if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('slugs',nargs='*')
    parser.add_argument('--source',choices=['both','live','gallery'],default='both')
    parser.add_argument('--widths',nargs='+',type=int,default=[390,1440])
    parser.add_argument('--jobs',type=int,default=4)
    raise SystemExit(asyncio.run(runner.run(parser.parse_args(),SCENARIOS)))
