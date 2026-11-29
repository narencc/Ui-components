"""Compare Reasoning Summary keyboard, disclosure and completion states at both widths."""
import argparse
import asyncio
import importlib.util
from pathlib import Path
from playwright.async_api import expect

spec = importlib.util.spec_from_file_location("coverage_runner", Path(__file__).with_name("sparse-action-coverage.py"))
runner = importlib.util.module_from_spec(spec)
spec.loader.exec_module(runner)


async def navigation(d):
    part = lambda name: d.part("ui-rsc__" + name)
    kinds, models = part("kind"), part("model-btn")
    sources, steps = part("sources"), part("toggle")

    async def move(key, target):
        await d.page.keyboard.press(key)
        await expect(target).to_be_focused()

    async def model_layout():
        for label in await part("model-name").all() + await part("role").all():
            if await label.is_visible():
                assert await label.evaluate("e=>e.scrollWidth <= e.clientWidth + 1"), await label.text_content()
                await d.bounds(label)
        for duration in await part("mtime").all():
            await d.bounds(duration)

    # Change models with both the detail and the growing step list on screen.
    await d.activate(steps)
    await d.activate(models.first)
    await d.activate(models.last)
    await model_layout()
    await d.activate(sources)
    await expect(steps).to_have_attribute("aria-expanded","false")
    await expect(models.last).to_have_attribute("aria-expanded","true")
    await sources.press("Escape")
    await expect(models.last).to_have_attribute("aria-expanded","false")
    await expect(sources).to_have_attribute("aria-expanded","false")
    await expect(sources).to_be_focused()

    await expect(part("label")).to_have_text("Reasoned for",timeout=15000)
    await expect(part("sr")).to_have_text("Reasoned for 11s, 6 steps")
    await kinds.first.focus()
    for key, i in [("ArrowLeft",0),("ArrowDown",2),("End",3),("ArrowRight",3),
                   ("ArrowUp",1),("Home",0),("ArrowRight",1)]:
        await move(key,kinds.nth(i))
    # Reverse Tab should return to the last visited member of each group.
    await kinds.nth(1).press("Tab")
    await d.page.keyboard.press("Home")
    await expect(models.first).to_be_focused()
    await move("Shift+Tab",kinds.nth(1))
    await move("Tab",models.first)
    await move("End",models.last)
    await move("ArrowDown",models.last)
    await move("ArrowUp",models.nth(1))
    await models.nth(1).press("Space")
    await expect(models.nth(1)).to_have_attribute("aria-expanded","true")
    await move("Tab",sources)
    await move("Shift+Tab",models.nth(1))
    await move("Tab",sources)
    await move("Tab",steps)
    await steps.press("Enter")
    await expect(steps).to_have_attribute("aria-expanded","true")
    for row in await part("steps").first.locator("li").all():
        await d.bounds(row)
    await steps.press("Escape")
    await expect(steps).to_be_focused()
    await expect(steps).to_have_attribute("aria-expanded","false")
    await expect(models.nth(1)).to_have_attribute("aria-expanded","false")
    await model_layout()

    # Once used, the live preview keeps the result when its last panel closes.
    await asyncio.sleep(6.5)
    await expect(part("label")).to_have_text("Reasoned for")
    await expect(part("total")).to_have_text("11s")
    await expect(part("sr")).to_have_text("Reasoned for 11s, 6 steps")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source",choices=["live","gallery","both"],default="both")
    parser.add_argument("--widths",nargs="+",type=int,default=[390,1440])
    parser.set_defaults(jobs=4,slugs=["reasoning-summary"])
    raise SystemExit(asyncio.run(runner.run(parser.parse_args(),{"reasoning-summary":navigation})))
