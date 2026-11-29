"""Compare keyboard navigation, commit/cancel, focus and panel bounds in both pickers."""
import argparse
import asyncio
import calendar
import runpy
from datetime import date, timedelta
from pathlib import Path
from playwright.async_api import expect

run = runpy.run_path(str(Path(__file__).with_name("sparse-action-coverage.py")))["run"]


def shift_month(day, count):
    year, month = divmod(day.year * 12 + day.month - 1 + count, 12)
    return date(year, month + 1, min(day.day, calendar.monthrange(year, month + 1)[1]))


async def calendar_keys(d):
    panel = d.part("ui-dpkc__panel")
    for index in (0, 1):
        trigger = d.part("ui-dpkc__trigger").nth(index)
        await trigger.press("ArrowUp")
        await d.bounds(panel)
        day = panel.locator("button[data-day]:focus")
        await expect(day).to_have_count(1)
        initial = date.fromisoformat(await day.evaluate("""e=>{
            const d=new Date(Number(e.dataset.day));
            return [d.getFullYear(),d.getMonth()+1,d.getDate()].map(x=>String(x).padStart(2,'0')).join('-');
        }"""))
        next_month = shift_month(initial, 1)
        monday = next_month - timedelta(days=next_month.weekday())
        sunday = monday + timedelta(days=6)
        async def move(key, expected):
            await d.page.keyboard.press(key)
            await expect(day).to_have_attribute("aria-label", expected.strftime("%A, %d %B %Y").replace(", 0", ", "))
            await expect(day).to_have_attribute("tabindex", "0")
            await d.bounds(day)
        await move("PageDown", next_month)
        await move("Home", monday)
        await move("End", sunday)
        if index == 0:
            await expect(day).to_have_attribute("aria-disabled", "true")
            await day.press("Enter")
            await expect(panel).to_be_visible()
            year_later = shift_month(sunday, 12)
            await move("Shift+PageDown", year_later)
            await move("Shift+PageUp", shift_month(year_later, -12))
            await move("ArrowLeft", shift_month(year_later, -12) - timedelta(days=1))
            await day.press("Escape")
        else:
            await day.press("Enter")
            await expect(trigger).to_contain_text(str(sunday.year))
            await d.activate(trigger)
            await expect(day).to_have_attribute("data-chosen", "true")
            await day.press("Escape")
        await expect(trigger).to_be_focused()
        await expect(panel).to_have_count(0)


async def color_keys(d):
    part = lambda name: d.part("ui-clpc__" + name)
    panel, field, trigger = part("pop"), part("input"), part("trigger")
    if not await panel.is_visible():
        await d.activate(trigger)
    for draft, value in [("#abc", "AABBCC"), ("rgb(51, 102, 153)", "336699")]:
        await field.fill(draft)
        await field.press("Enter")
        await expect(field).to_have_value(value)
        await expect(trigger).to_contain_text("#" + value)
    await field.fill("bad-color")
    await field.press("Enter")
    await expect(field).to_have_attribute("aria-invalid", "true")
    await field.press("Tab")
    await expect(field).to_have_value("336699")
    area, hue = part("area"), part("slider")
    for control, key, expected in [
        (area, "Home", "Saturation 0%, brightness 60%"),
        (area, "Shift+ArrowRight", "Saturation 10%, brightness 60%"),
        (area, "PageDown", "Saturation 10%, brightness 50%"),
        (area, "End", "Saturation 100%, brightness 50%"),
        (hue, "End", "360°, red"), (hue, "PageDown", "350°, red"), (hue, "Home", "0°, red"),
    ]:
        await control.press(key)
        await expect(control).to_have_attribute("aria-valuetext", expected)
        await d.bounds(control)
    presets = panel.get_by_role("radio")
    await presets.first.press("End")
    await expect(presets.last).to_be_focused()
    await expect(presets.last).to_be_checked()
    await d.bounds(presets.last)
    color = await field.input_value()
    await presets.last.press("Escape")
    await d.activate(trigger)
    await expect(field).to_have_value(color)
    await d.bounds(panel)
    await d.bounds(field)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("slugs", nargs="*")
    parser.add_argument("--widths", nargs="+", type=int, default=[390, 1440])
    parser.add_argument("--source", choices=["gallery", "live", "both"], default="both")
    parser.add_argument("--jobs", type=int, default=3)
    raise SystemExit(asyncio.run(run(parser.parse_args(), {"date-picker": calendar_keys, "color-picker": color_keys})))
