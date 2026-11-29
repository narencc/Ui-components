"""Exercise Agent Crew's checkout and project-switching workflows on both previews."""
import asyncio
import os
import re

from playwright.async_api import async_playwright, expect


async def checkout(browser, live):
    gallery = os.environ.get('GALLERY_URL', 'http://127.0.0.1:8000').rstrip('/')
    url = 'https://www.affectui.com/components/agent-crew' if live else gallery + '/previews/agent-crew.html'
    viewport = {'width': 1470, 'height': 1050} if live else {'width': 804, 'height': 610}
    page = await browser.new_page(viewport=viewport)
    try:
        await page.goto(url)
        preview = page.locator('#preview .stage__look' if live else 'main').first
        await preview.scroll_into_view_if_needed()
        await preview.get_by_role('treeitem').first.wait_for()
        if live:
            await page.get_by_role('button', name='Reset preview').click()
        else:
            await page.reload()

        cards = preview.locator('.ui-acrc__node' if live else '.card')
        panel = preview.locator('.ui-acrc__panel' if live else 'dialog[open]')
        await cards.first.click()
        await panel.get_by_role('button', name='Pause', exact=True).click()
        await expect(cards.first).to_have_attribute('aria-label', re.compile('Paused'))
        researcher = cards.and_(preview.locator('[aria-label^="Researcher"]'))
        await expect(researcher).to_contain_text('Found the cause', timeout=11200)
        await panel.get_by_role('button', name='Resume', exact=True).click()
        await page.keyboard.press('Escape')

        for name, count in [('Write the launch post', 5), ('Migrate to Postgres 17', 6), ('Fix the checkout crash', 8)]:
            await preview.locator('button[aria-haspopup=listbox]').click()
            await preview.get_by_role('option', name=name).click()
            await expect(cards).to_have_count(count)
        await expect(cards.first).to_contain_text('Merge PR #482?', timeout=24000)
        await cards.first.click()
        await panel.get_by_role('button', name='Approve', exact=True).click()
        await expect(cards.first).to_contain_text('Merged PR #482')
        print(('Live' if live else 'Standalone') + ' Agent Crew passed.', flush=True)
    finally:
        await page.close()


async def main():
    async with async_playwright() as playwright:
        browser = await playwright.chromium.launch(channel='chrome', args=[
            '--disable-background-timer-throttling', '--disable-renderer-backgrounding'
        ])
        try:
            await asyncio.gather(checkout(browser, True), checkout(browser, False))
        finally:
            await browser.close()


if __name__ == '__main__':
    asyncio.run(main())
