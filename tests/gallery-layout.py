"""Check the bundled offline gallery with Playwright for Python and Google Chrome."""
import argparse
import asyncio
from pathlib import Path
from playwright.async_api import async_playwright

INDEX = (Path(__file__).resolve().parents[1] / "index.html").as_uri()


async def select(page, slug):
    await page.evaluate("""slug => {
        window.previousPreview = document.querySelector('#preview').contentDocument;
        location.hash = slug;
    }""", slug)
    await page.wait_for_function("""slug => {
        const frame = document.querySelector('#preview');
        const doc = frame.contentDocument;
        return document.querySelector('#download').download === slug + '.html' &&
            doc && doc !== window.previousPreview && doc.querySelector('main')?.childElementCount;
    }""", arg=slug)
    return page.frame_locator("#preview")


async def check_width(browser, width):
    page = await browser.new_page(viewport={"width": width, "height": 960})
    errors = []
    page.on("pageerror", lambda error: errors.append((page.url.split("#")[-1],str(error))))
    await page.goto(INDEX)
    slugs = await page.evaluate("window.REFERENCE_COMPONENTS.map(item => item.slug)")
    for slug in slugs:
        await select(page, slug)
        try:
            await page.wait_for_function("""() => {
                const frame = document.querySelector('#preview');
                const main = frame.contentDocument.querySelector('main');
                return main.offsetWidth && frame.clientHeight + 1 >= main.offsetHeight;
            }""", timeout=4000)
        except Exception as exc:
            raise AssertionError(f"{slug} at {width}px exceeds its preview frame") from exc

    for slug, trigger, menu in [
        ("date-picker", "ui-dpkc__trigger", "ui-dpkc__panel"),
        ("select", "ui-selc__trigger", "ui-selc__list"),
        ("time-picker", "ui-tpkc__toggle", "ui-tpkc__list"),
    ]:
        frame = await select(page, slug)
        await frame.locator(f'main [data-part~="{trigger}"]').first.click()
        panel = frame.locator(f'main [data-part~="{menu}"]')
        await panel.wait_for()
        assert await panel.evaluate("""panel => {
            const r = panel.getBoundingClientRect();
            return r.width > 0 && r.height > 0 && r.left >= 0 && r.right <= innerWidth + 1 &&
                r.top >= 0 && r.bottom <= innerHeight + 1;
        }"""), (width, slug)

    frame = await select(page, "dropzone")
    await frame.locator('main [data-part="ui-dzc__row"]').nth(3).wait_for()
    body = frame.locator('main [data-part="ui-dzc__body"]')
    assert await body.evaluate("e => e.scrollHeight <= e.clientHeight + 1"), (width, "uploads")

    frame = await select(page, "agent-findings")
    await frame.locator('main [data-part="ui-afc__slot"]').nth(1).wait_for()
    await page.wait_for_function("""() => {
        const doc = document.querySelector('#preview').contentDocument;
        const feed = doc.querySelector('main [data-part="ui-afc__feed"]');
        const rows = feed.querySelectorAll('[data-part="ui-afc__slot"]');
        return rows.length >= 2 && [...rows].every(row =>
            row.getBoundingClientRect().bottom <= feed.getBoundingClientRect().bottom + 1);
    }""")
    frame = await select(page, "stepper-form")
    submit = frame.locator('main [type="submit"]')
    assert await submit.evaluate("""e => {
        const r=e.getBoundingClientRect(), foot=e.closest('[data-part~="ui-stpc__foot"]').getBoundingClientRect();
        return r.left >= foot.left && r.right <= foot.right + 1;
    }"""), (width, "Continue button")

    frame = await select(page, "repo-map")
    await frame.locator('main [data-part="ui-rpmc__agent"]').first.click()
    assert await frame.locator('main [data-part="ui-rpmc__area"]').evaluate("""area => {
        const r = area.getBoundingClientRect();
        const boxes = [...area.querySelectorAll('[data-part="ui-rpmc__tile"]')].map(e=>e.getBoundingClientRect());
        return boxes.length > 1 && boxes.every((b,i)=>b.width > 0 && b.left >= r.left - 1 &&
            b.right <= r.right + 1 && b.bottom <= r.bottom + 1 && boxes.slice(i+1).every(c=>
                Math.min(b.right,c.right)-Math.max(b.left,c.left) <= 1 ||
                Math.min(b.bottom,c.bottom)-Math.max(b.top,c.top) <= 1));
    }"""), (width, "file tiles overlap or exceed the map")

    frame = await select(page, "decision-tree")
    await frame.locator('main [data-part="ui-dctc__opt"]').first.click()
    await frame.locator('main [data-part="ui-dctc__sopt"]').first.wait_for()

    if width == 1440:
        await select(page, "stat-card")
        desktop_height = await page.locator("#preview").evaluate("f=>f.clientHeight")
        await page.set_viewport_size({"width": 390, "height": 960})
        await page.wait_for_function("h=>document.querySelector('#preview').clientHeight > h + 100", arg=desktop_height)
        await page.set_viewport_size({"width": width, "height": 960})
        await page.wait_for_function("h=>document.querySelector('#preview').clientHeight <= h + 1", arg=desktop_height)
    assert not errors, (width, errors)
    await page.close()
    print(f"{width}px: {len(slugs)} gallery entries and expanded-state checks passed", flush=True)


async def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--browser", choices=["chrome", "webkit"], default="chrome")
    args = parser.parse_args()
    async with async_playwright() as pw:
        browser = await (pw.webkit.launch() if args.browser == "webkit" else pw.chromium.launch(channel="chrome"))
        await asyncio.gather(*(check_width(browser, w) for w in (1440, 390)))
        await browser.close()


if __name__ == "__main__":
    asyncio.run(main())
