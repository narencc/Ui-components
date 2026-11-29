"""Compare stateful public preview interactions with the local gallery in Chromium.

Run with Playwright for Python and Google Chrome installed, with the gallery served on port 8000.
Pass component slugs to run a subset.
"""
import asyncio
from datetime import datetime, timedelta
import os
import re
import sys
from playwright.async_api import async_playwright, expect

LOCAL = os.environ.get("GALLERY_URL", "http://127.0.0.1:8000").rstrip("/")


class Demo:
    def __init__(self, root, live):
        self.root = root
        self.live = live

    def part(self, name):
        return self.root.locator("." + name if self.live else '[data-part~="' + name + '"]')

    async def click(self, name):
        await self.root.get_by_role("button", name=name, exact=False).first.click(timeout=7000)


async def permission(d):
    await d.root.get_by_role("radio", name="1 hour").click()
    await d.click("Allow for 1 hour")
    await expect(d.part("ui-prc__result-note")).to_contain_text("min left")
    await d.click("Revoke")
    await d.root.get_by_role("radio", name="Always").click()
    await d.click("Always allow")
    await expect(d.part("ui-prc__result-head")).to_contain_text("Always allowed")
    await d.click("Revoke")
    await d.click("Deny")
    await expect(d.part("ui-prc__result-note")).to_contain_text("won't do it")
    await d.click("Change")
    await d.root.get_by_role("radio", name="1 hour").click()
    await d.click("Allow for 1 hour")
    await expect(d.part("ui-prc__result-head")).to_contain_text("Access expired", timeout=9500)


async def approval(d):
    await d.root.locator("input[type=checkbox]").check(force=True)
    await d.click("Approve")
    await expect(d.part("ui-apc__row-status")).to_contain_text("Always")
    await d.click("Replay")
    await d.click("Deny")
    await expect(d.part("ui-apc__row-status")).to_contain_text("Denied")
    await d.click("Replay")
    await expect(d.root.get_by_role("button", name="Approve")).to_be_enabled()


async def setup(d):
    await d.click("Choose a workspace name")
    await d.click("Invite your teammates")
    await expect(d.part("ui-sgdc__count")).to_have_text("3/6")
    await d.click("Set up billing")
    await d.click("Add a payment method")
    await expect(d.part("ui-sgdc__count")).to_have_text("4/6")
    await d.click("Minimize setup guide")
    await expect(d.part("ui-sgdc__body")).to_have_attribute("data-hidden", "true")
    await d.click("Expand setup guide")
    await d.click("Close setup guide")
    await expect(d.part("ui-sgdc__count")).to_have_text("1/6")


async def kpi(d):
    plot = d.part("ui-kpic__plot")
    await plot.focus()
    await plot.press("ArrowRight")
    await plot.press("ArrowRight")
    await expect(d.part("ui-kpic__date")).to_have_text("Tue, Mar 4")
    await expect(d.part("ui-kpic__num").first).to_have_text("$4.7k")
    box = await plot.bounding_box()
    await plot.hover(position={"x":box["width"]-2,"y":box["height"]/2})
    await expect(d.part("ui-kpic__date")).to_have_text("Sun, Mar 9")
    await plot.press("ArrowLeft")
    await expect(d.part("ui-kpic__date")).to_have_text("Sat, Mar 8")


async def compact(d):
    for period,total,largest in [("30d","$57,600","Organic search"),("90d","$164,200","Organic search"),("7d","$13,590","Direct")]:
        await d.root.get_by_role("radio",name=period,exact=True).click()
        await expect(d.part("ui-cbc__label").first).to_have_text(largest)
        await expect(d.part("ui-cbc__big")).to_have_text(total,timeout=2600)


async def dial(d):
    await d.root.get_by_role("radio",name="Full auto").click()
    await expect(d.part("ui-adlc__roll").first).to_have_text("5")
    await d.click("Always ask before: Read files and docs")
    await expect(d.part("ui-adlc__roll").first).to_have_text("4")
    await d.root.get_by_role("radio",name="If risky").click()
    await expect(d.part("ui-adlc__roll").first).to_have_text("1")
    await d.root.get_by_role("radio",name="Full auto").click()
    await d.part("ui-adlc__row").filter(has_text="Read files and docs").get_by_role("button").click()
    await expect(d.part("ui-adlc__roll").first).to_have_text("5")


async def window(d):
    grips=d.part("ui-rwnc__grip")
    for _ in range(2):
        await grips.first.press("ArrowRight")
    await grips.last.press("ArrowLeft")
    await expect(grips.first).to_have_attribute("aria-valuetext","09:10")
    await expect(grips.last).to_have_attribute("aria-valuetext","09:55")
    await d.part("ui-rwnc__block").press("ArrowLeft")
    await expect(grips.first).to_have_attribute("aria-valuetext","09:05")
    await expect(grips.last).to_have_attribute("aria-valuetext","09:50")


async def combo(d):
    field=d.root.get_by_role("combobox")
    await field.click()
    await field.fill("Jonas")
    await d.root.get_by_role("option").filter(has_text="Jonas").first.wait_for()
    await d.root.get_by_role("option").filter(has_text="Jonas").first.click()
    await expect(d.part("ui-cbxc__count")).to_contain_text("1")
    await field.fill("Sara")
    await d.root.get_by_role("option").filter(has_text="Sara").first.wait_for()
    await d.root.get_by_role("option").filter(has_text="Sara").first.click()
    await expect(d.part("ui-cbxc__count")).to_contain_text("2")
    await field.fill("Jonas")
    await d.root.get_by_role("option").filter(has_text="Jonas").first.click()
    await expect(d.part("ui-cbxc__count")).to_contain_text("1")
    await field.fill("Nora Example")
    await d.root.get_by_role("option").filter(has_text="Nora Example").click()
    await expect(d.part("ui-cbxc__count")).to_contain_text("2")
    await field.press("Escape")
    await expect(field).to_have_attribute("aria-expanded","false")


async def command(d):
    field=d.root.get_by_role("combobox")
    await field.fill("Reports")
    await field.press("ArrowDown")
    await field.press("Enter")
    await expect(d.part("ui-cmc__done-text")).to_have_text("Reports")
    await field.fill("quasar")
    await expect(d.root.get_by_role("option")).to_contain_text("quasar")
    await field.press("Enter")
    await expect(d.part("ui-cmc__done-text")).to_contain_text("quasar")


async def integrations(d):
    field=d.root.get_by_role("combobox")
    await field.fill("figma")
    await expect(d.part("ui-ipc__host")).to_have_text("figma.com")
    await d.root.get_by_role("switch",name="Connect Figma").click()
    await field.fill("stripe")
    await expect(d.root.get_by_role("switch",name="Disconnect Stripe")).to_be_checked()
    await field.fill("figma")
    await expect(d.root.get_by_role("switch",name="Disconnect Figma")).to_be_checked()
    await field.press("Enter")
    await expect(d.root.get_by_role("switch",name="Connect Figma")).not_to_be_checked()
    await field.fill("qqzz")
    await expect(d.root).to_contain_text("No integrations match")


async def flow(d):
    plus=d.root.get_by_role("button",name="Add a step after New signup",exact=True)
    if d.live:
        decline=d.root.page.get_by_role("dialog",name="Cookies").get_by_role("button",name="Decline")
        if await decline.is_visible(): await decline.click()
    await plus.scroll_into_view_if_needed()
    await plus.click()
    await d.part("ui-flbc__item-btn").filter(has_text="HTTP request").press("Enter")
    await d.part("ui-flbc__step").filter(has_text="HTTP request").hover()
    await d.root.get_by_role("button",name="Remove HTTP request").press("Enter")
    await expect(d.part("ui-flbc__foot")).to_contain_text("Removed")
    await d.click("Undo")
    await expect(d.part("ui-flbc__title").filter(has_text="HTTP request")).to_have_count(1)
    await d.click("Run test")
    await expect(d.part("ui-flbc__foot")).to_contain_text("7 steps ran",timeout=18000)
    await expect(d.part("ui-flbc__step").locator('xpath=self::*[@data-status="skipped"]')).to_have_count(2)


async def writing(d):
    await d.click("Make it shorter")
    await expect(d.part("ui-wac__msg--assistant").last).to_contain_text("Friday",timeout=4000)
    f=d.root.locator("textarea")
    await f.fill("Please polish these notes.")
    await d.root.get_by_role("button", name="Send", exact=True).click()
    await expect(d.part("ui-wac__msg--user")).to_have_count(2)
    await expect(d.part("ui-wac__msg--assistant").last).not_to_have_text("Writing…",timeout=3500)
    await d.click("New chat")
    await expect(d.part("ui-wac__greeting")).to_have_text("What should we write?")
    await d.click("Dictate")
    await expect(d.root.get_by_role("button",name="Stop dictation")).to_have_attribute("aria-pressed","true")
    await expect(f).to_have_value(re.compile("Write a friendly"),timeout=2400)


async def toast(d):
    await d.click("Upload report")
    await expect(d.part("ui-tsc__title").filter(has_text="Uploading report")).not_to_have_count(0)
    await expect(d.part("ui-tsc__title").filter(has_text="Report uploaded")).not_to_have_count(0, timeout=3800)
    await d.click("Sync")
    await expect(d.part("ui-tsc__title").filter(has_text="Couldn't sync")).not_to_have_count(0, timeout=3800)
    await d.click("Delete file")
    await d.part("ui-tsc__list").hover()
    await d.part("ui-tsc__action").filter(has_text="Undo").first.click()
    await expect(d.part("ui-tsc__title").filter(has_text="File restored")).not_to_have_count(0)


async def issues(d):
    await d.click("Next issue")
    await d.click("Next issue")
    await expect(d.part("ui-aisc__count")).to_have_text("3 / 6")
    await d.click("Previous issue")
    await expect(d.part("ui-aisc__count")).to_have_text("2 / 6")
    await d.click("Cycle")
    active=d.root.locator('[aria-roledescription="slide"][aria-hidden="false"]')
    await expect(active).to_have_attribute("aria-label",re.compile("^1 of 6"))
    await expect(active).to_have_attribute("aria-label",re.compile("^2 of 6"),timeout=6200)
    await d.click("Stack")
    await expect(d.part("ui-aisc__count")).to_have_text("1 / 6")


async def delegate(d):
    task=d.root.locator('[data-task-id="notes"]')
    await task.focus()
    await task.press("Enter")
    await task.press("2")
    await expect(d.root.locator('[data-agent="writer"] [data-chip-id="notes"]')).to_have_count(1)
    await expect(d.part("ui-dbc__spend")).to_have_text("$2.16 in queues")
    sdk=d.root.locator('[data-chip-id="sdk"]')
    await sdk.focus()
    await sdk.press("Enter")
    await sdk.press("Escape")
    await expect(d.root.locator('[data-agent="coder"] [data-chip-id="sdk"]')).to_have_count(1)
    await sdk.press("Enter")
    await sdk.press("4")
    await expect(d.root.locator('[data-agent="ops"] [data-chip-id="sdk"]')).to_be_visible()
    await expect(d.part("ui-dbc__spend")).to_have_text("$1.76 in queues")
    await d.root.get_by_role("switch").click()
    await expect(d.root.locator("[data-task-id]")).to_have_count(2,timeout=4500)
    await d.root.get_by_role("switch").click()
    await expect(d.root.get_by_role("switch")).not_to_be_checked()
    task=d.root.locator('[data-task-id]').first
    task_id=await task.get_attribute("data-task-id")
    writer=d.root.locator('[data-agent="writer"]')
    await task.drag_to(writer)
    await expect(writer.locator(f'[data-chip-id="{task_id}"]')).to_be_visible()


async def sensors(d,prefix):
    chart=d.part(prefix+"__chart");head=d.part(prefix+"__tip-head")
    await chart.focus()
    await chart.press("ArrowLeft")
    first=await head.inner_text()
    await chart.press("ArrowLeft")
    await expect(head).not_to_have_text(first)
    await chart.press("ArrowRight")
    await expect(head).to_have_text(first)
    await chart.press("Escape")
    await expect(head).to_have_count(0)


async def activity(d):
    chart=d.part("ui-aact__chart")
    await chart.focus()
    await chart.press("ArrowDown")
    first=await d.part("ui-aact__tip-head").inner_text()
    await chart.press("ArrowDown")
    await expect(d.part("ui-aact__tip-head")).not_to_have_text(first)
    await chart.press("ArrowUp")
    await expect(d.part("ui-aact__tip-head")).to_have_text(first)
    await chart.press("ArrowLeft")
    await expect(d.part("ui-aact__tip-row")).to_contain_text("Day")
    before=await d.part("ui-aact__value").inner_text()
    await expect(d.part("ui-aact__value")).not_to_have_text(before,timeout=2500)


async def split(d):
    rows=d.part("ui-atsc__parts").locator("li")
    for i in [1,3,0]:
        await rows.nth(i).focus()
        await expect(d.part("ui-atsc__legend").locator("span[data-on]")).to_have_text(["Working","Tool calls","Waiting on you","Idle"][i])
    first=await d.part("ui-atsc__value").inner_text()
    await expect(d.part("ui-atsc__value")).not_to_have_text(first,timeout=4000)


async def trends(d,stat=False):
    if not stat:
        await d.root.get_by_role("radio",name="Bar",exact=True).click()
        await expect(d.part("ui-trc").first).to_have_attribute("data-variant","bar")
    await d.root.get_by_role("radio",name="30D",exact=True).click()
    summary=d.part("ui-statc__value" if stat else "trd-demo__value").first
    await expect(summary).to_contain_text("$13.4k")
    plot=d.part("ui-trc__plot").first
    await plot.focus()
    await plot.press("ArrowRight")
    await plot.press("ArrowRight")
    tooltip=d.part("ui-trc__tag" if stat else "ui-trc__tooltip").first
    await expect(tooltip).to_contain_text("Feb 9")
    await d.root.get_by_role("radio",name="7D",exact=True).click()
    await expect(summary).to_contain_text("$2.7k")
    if not stat:
        await d.root.get_by_role("radio",name="Line",exact=True).click()
        await expect(d.part("ui-trc").first).to_have_attribute("data-variant","line")


async def projects(d):
    await d.part("ui-pcc__status").click()
    await d.root.get_by_role("radio",name="In review").click()
    await expect(d.part("ui-pcc__status-text")).to_have_text("In review")
    await d.root.get_by_role("button",name="Only Mara's subtasks").click()
    await expect(d.part("ui-pcc__caption")).to_contain_text("2 of 2")
    task=d.root.get_by_role("checkbox",name=re.compile("Welcome screen"))
    await task.click()
    await expect(task).not_to_be_checked()
    await expect(d.part("ui-pcc__num")).to_have_text("2")
    await task.click()
    await expect(d.part("ui-pcc__num")).to_have_text("3")


async def attempts(d):
    pick=d.root.get_by_role("radio",name=re.compile("Use Opus"))
    await expect(pick).to_be_attached(timeout=12500)
    await pick.click()
    await expect(d.root.get_by_role("radio",name=re.compile("Using Opus"))).to_be_checked()
    await d.root.get_by_role("radio",name=re.compile("Use GPT")).click()
    await expect(d.root.get_by_role("radio",name=re.compile("Using GPT"))).to_be_checked()
    await expect(d.part("ui-pac__sum")).to_contain_text("$0.76",timeout=4000)


async def compact_context(d):
    await expect(d.part("ui-cpxc__row").filter(has_text="Rounding happens")).to_have_count(1,timeout=7000)
    await d.click("Compact now")
    await expect(d.part("ui-cpxc__btn")).to_be_disabled()
    await expect(d.part("ui-cpxc__sr")).to_contain_text("Compacted",timeout=3500)
    summary=await d.part("ui-cpxc__sr").text_content()
    amounts=re.search(r"([\d.]+)(K?) to ([\d.]+)(K?) tokens",summary,re.I)
    assert amounts, summary
    original=float(amounts[1])*(1000 if amounts[2] else 1)
    reduced=float(amounts[3])*(1000 if amounts[4] else 1)
    assert reduced < original, summary
    await expect(d.part("ui-cpxc__row").filter(has_text="edit_file")).to_have_count(1,timeout=5500)
    await d.click("Compact now")
    await expect(d.part("ui-cpxc__btn")).to_be_enabled(timeout=3000)


async def date_range(d):
    trigger = d.part("ui-drpc__trigger")
    if await trigger.get_attribute("aria-expanded") == "false":
        await trigger.click()
    await d.part("ui-drpc__preset").filter(has_text="Last 7 days").click()
    await d.root.get_by_role("radio",name="Previous period").click()
    await expect(d.part("ui-drpc__compare-range")).to_contain_text("vs.")
    await expect(d.part("ui-drpc__count")).to_have_text("7 days")
    await d.click("Previous month")
    days=d.root.locator("[data-day]:visible:not(:disabled)")
    await days.nth(2).click()
    await days.nth(10).click()
    await expect(d.part("ui-drpc__count")).to_have_text("9 days")
    applied=await d.part("ui-drpc__summary-range").locator("span").first.inner_text()
    await d.click("Apply")
    await expect(d.part("ui-drpc__trigger-range")).to_have_text(applied)
    await d.part("ui-drpc__trigger").click()
    await d.root.get_by_role("option",name="Yesterday").click()
    await d.click("Cancel")
    await expect(d.part("ui-drpc__trigger-range")).to_have_text(applied)


async def ledger(d):
    price=d.root.get_by_role("button",name=re.compile("^Undo: Changed price"))
    await expect(d.part("ui-ldgc__row").filter(has_text="Updated 212 deals")).to_have_count(1,timeout=10000)
    await price.click()
    await expect(d.part("ui-ldgc__sum")).to_contain_text("2 undone")
    await d.root.get_by_role("button",name=re.compile("^Redo: Changed price")).click()
    await expect(d.part("ui-ldgc__sum")).not_to_contain_text("undone")
    await expect(price).to_be_enabled()


async def settings(d):
    site=d.root.get_by_placeholder("yourstore.com")
    original=await site.input_value()
    await site.fill("xx")
    await site.blur()
    await expect(site).to_have_attribute("aria-invalid","true")
    await site.fill("store.example")
    await d.click("Discard")
    await expect(site).to_have_value(original)
    await d.part("ui-isc__zone-btn").click()
    search=d.root.get_by_role("textbox",name="Search time zones")
    await search.fill("Tokyo")
    await d.root.get_by_role("option").filter(has_text="Tokyo").click()
    await d.click("Save")
    await expect(d.part("ui-isc__zone-value")).to_contain_text("Tokyo")
    await d.click("Generate a new API key")
    await expect(d.root.get_by_role("button",name="Hide key")).to_be_visible(timeout=3500)
    await d.click("Hide key")
    await expect(d.root.get_by_role("button",name="Show key")).to_be_visible()


async def model(d):
    await d.part("ui-mdpc__trigger").click()
    await d.root.get_by_role("option",name=re.compile("^Opus")).click()
    await expect(d.part("ui-mdpc__trigger")).to_have_attribute("aria-label","Model: Opus 5.5")
    await d.part("ui-mdpc__trigger").click()
    await d.root.get_by_role("switch",name="Extended thinking").click()
    await d.root.get_by_role("radio",name="High").click()
    await d.root.get_by_role("switch",name="Web search").click()
    await expect(d.root.get_by_role("radio",name="High")).to_be_checked()
    await d.root.page.mouse.move(5,5)
    await expect(d.part("ui-mdpc__sr")).to_contain_text("8.4s",timeout=3000)
    await d.root.get_by_role("listbox").press("Escape")
    await expect(d.part("ui-mdpc__trigger")).to_have_attribute("aria-expanded","false")


async def billing(d):
    await d.click("Add product")
    await d.root.get_by_role("option",name=re.compile("Platform licence")).click()
    await d.part("ui-bsc__select").click()
    await d.root.get_by_role("option",name="3 months",exact=True).click()
    total=d.part("ui-bsc__total").last
    await expect(total).to_contain_text("$8,599.00")
    await d.click("Add discount")
    await expect(total).to_contain_text("$7,739.10")
    await d.click("Add minimum")
    await expect(total).to_contain_text("$10,000.00")
    await d.click("Remove Minimum commitment")
    await expect(total).to_contain_text("$7,739.10")
    cost=d.root.get_by_role("textbox",name="Platform licence price")
    await cost.focus()
    await cost.press("ControlOrMeta+a")
    await cost.press("8")
    await cost.press("0")
    await cost.press("0")
    await cost.blur()
    await expect(total).to_contain_text("$6,659.10")


async def memories(d):
    await d.click("New memory")
    field=d.root.get_by_role("textbox",name="New memory")
    await field.fill("Show release dates as ISO dates")
    await d.part("ui-mpc__new").get_by_role("radio",name="Projects").click()
    await field.press("Enter")
    item=d.part("ui-mpc__item").filter(has_text="Show release dates as ISO dates")
    await expect(item).to_have_count(1)
    await item.hover()
    await item.get_by_role("button",name=re.compile("^Edit")).click()
    edit=d.root.get_by_role("textbox",name="Edit memory")
    await edit.fill("Use ISO dates for all releases")
    await edit.press("Enter")
    item=d.part("ui-mpc__item").filter(has_text="Use ISO dates for all releases")
    await item.hover()
    await item.get_by_role("button",name=re.compile("^Pause")).click()
    await item.get_by_role("button",name=re.compile("^Forget")).click()
    await d.click("Undo")
    await expect(d.part("ui-mpc__item").filter(has_text="Use ISO dates for all releases")).to_have_count(1)


async def checkpoints(d):
    rows=d.part("ui-ackc__row")
    await expect(rows.filter(has_text="Wrote the plan copy")).to_have_count(1,timeout=6000)
    # A clipped list can contain every checkpoint while displaying only its first two.
    await expect(rows.nth(3)).to_be_visible(timeout=6000)
    assert await rows.nth(2).evaluate("""row =>
        row.getBoundingClientRect().bottom <= row.parentElement.getBoundingClientRect().bottom + 1
    """), "Third checkpoint is clipped"
    row=rows.first
    await row.focus()
    await row.press("Enter")
    await expect(d.part("ui-ackc__sum")).to_contain_text("2 attempts",timeout=3500)
    await expect(rows.filter(has_text="Switched to Stripe Elements")).not_to_have_count(0)
    await row.focus()
    await row.press("Enter")
    await expect(d.part("ui-ackc__sum")).to_contain_text("3 attempts",timeout=3500)


async def schedule(d):
    await d.root.get_by_role("radio",name="Manual").click()
    agent=d.root.get_by_role("button",name="Codex",exact=True)
    await agent.click()
    await expect(agent).to_have_attribute("aria-pressed","true")
    await agent.click()
    task=d.root.locator('[data-card="oauth"]')
    await task.click()
    await expect(d.root.get_by_role("dialog",name="Migrate auth to OAuth 2.1")).to_contain_text("140%")
    await task.click()
    await task.focus()
    for key in ["Space","ArrowRight","Enter"]:
        await task.press(key)
    await expect(d.root.locator('[data-cell="4"] [data-chip^="oauth"]')).to_contain_text("100%")
    await expect(d.root.locator('[data-cell="5"] [data-chip^="oauth"]')).to_contain_text("40%")


async def usage(d):
    columns = d.part("ui-muc__col")
    for metric, total in [("Cost", "$60.36"), ("Requests", "3,754"), ("Tokens", "9.76M")]:
        await d.click(metric)
        await expect(d.part("ui-muc__total")).to_contain_text(total)
        await columns.first.focus()
        await expect(d.part("ui-muc__tasks-title")).to_contain_text("Anthropic")
        await columns.first.press("ArrowRight")
        await expect(d.part("ui-muc__tasks-title")).to_contain_text("OpenAI")
        await expect(d.part("ui-muc__tip")).to_contain_text("GPT-5.5")
        await d.root.get_by_role("button", name=metric, exact=True).focus()
        await expect(d.part("ui-muc__tasks-title")).to_contain_text("across all models")


async def prompts(d):
    search = d.root.get_by_placeholder("Search templates")
    await search.fill("absent-name")
    await expect(d.root.get_by_text("No templates match")).to_be_visible()
    await search.fill("release")
    await d.root.get_by_role("option",name=re.compile("Write release notes")).click()
    await search.fill("")
    for key, value in [("product","Gallery"),("version","4.2"),("audience","Designers")]:
        await d.root.locator('[data-part$="__panel"]:not([inert]) input[data-var="'+key+'"], .ui-plic__panel:not([inert]) input[data-var="'+key+'"]').fill(value)
    await expect(d.part("ui-plic__preview").last).to_contain_text("Gallery 4.2 for Designers")
    await d.click("Use prompt")
    await expect(d.root.get_by_role("status")).to_contain_text("Write release notes used")
    await d.root.get_by_role("option",name=re.compile("Explain an error")).click()
    await d.root.get_by_role("option",name=re.compile("Write release notes")).click()
    await expect(d.root.locator('input[data-var="version"]:visible').last).to_have_value("4.2")


async def away(d):
    await d.click("Decide: Weekly report")
    await expect(d.part("ui-awc__counts")).to_have_attribute("aria-label", "1 needs you, 1 failed, 6 done")
    await d.click("Retry: Billing sync")
    await d.click("Decide: Ingest pipeline")
    await expect(d.part("ui-awc__counts")).to_have_attribute("aria-label", "8 done")
    await expect(d.root.get_by_text("Retried · synced all 3,900 invoices")).to_be_visible()
    await d.click("Show 3 more")
    await expect(d.root.get_by_role("button",name="Open: Flaky tests")).to_be_visible()
    await d.click("Got it")
    await d.click("You were away")
    await expect(d.root.get_by_role("button",name="Open: Weekly report")).to_be_visible()


async def recap(d):
    refund = d.root.locator('[data-card-id="refund"]')
    tickets = d.root.locator('[data-card-id="tickets"]')
    await d.click("Approve: Refund")
    await expect(refund.get_by_text("Approved",exact=True)).to_be_visible()
    await d.click("Undo: Answered")
    await expect(tickets.get_by_role("button",name=re.compile("Redo"))).to_be_visible()
    await d.click("Retry: Contact")
    await d.click("Redo: Answered")
    await expect(d.root.locator('[data-card-id="sync"]')).to_have_attribute("data-state","resolved")
    await d.click("Undo: Refund")
    await expect(refund.get_by_role("button",name=re.compile("Approve"))).to_be_visible()
    await expect(d.part("ui-rcp__counts").locator('[data-kind="done"] b')).to_have_text("4")


async def comments(d):
    field=d.root.get_by_role("textbox")
    await field.fill("/edit Make all links descriptive")
    await field.press("Enter")
    await d.root.get_by_role("tab",name=re.compile("Edits")).click()
    comment=d.part("ui-cpc__item").filter(has_text="Make all links descriptive")
    await comment.get_by_role("button",name="Run edit").click()
    await expect(comment.get_by_text("Edit applied")).to_be_visible()
    await comment.get_by_text("Undo").click()
    await comment.get_by_role("button",name="Resolve comment").click()
    await expect(comment.get_by_role("button",name="Reopen comment")).to_be_visible()
    await d.click("Sort comments")
    await d.root.get_by_role("menuitemradio",name="Oldest first").click()
    await expect(d.part("ui-cpc__item").locator("visible=true").first).to_contain_text("Theo Brandt")
    await comment.get_by_role("button",name="Reopen comment").click()
    await expect(comment.get_by_role("button",name="Run edit")).to_be_visible()


async def citations(d):
    chips=d.root.locator("button[data-source]").and_(d.part("ui-cac__chip"))
    await chips.nth(1).click()
    await expect(d.part("ui-cac__pv-title")).to_have_text("Designing cache-friendly prompts")
    await d.click("Copy quote")
    await expect(d.part("ui-cac__btn-text")).to_have_text("Copied")
    await d.click("Close source")
    third=d.root.locator('button[data-source="semantic"]').last
    await third.click()
    await expect(d.part("ui-cac__quote")).to_contain_text("40 ms")
    await d.click("Close source")
    await expect(third).to_have_attribute("aria-expanded","false")
    await d.part("ui-cac__marker").first.click()
    await expect(d.part("ui-cac__pv-domain")).to_have_text("tokenwise.dev")


async def experiment(d):
    await d.part("ui-xcc__toggle").click()
    await d.root.get_by_role("radio",name="Revenue").click()
    await expect(d.part("ui-xcc__lead")).to_contain_text("+17.4%")
    await d.root.get_by_role("radio",name=re.compile("Get started")).click()
    await expect(d.part("ui-xcc__caption")).to_contain_text(re.compile(r"C · [\d,]+ visitors"))
    await d.click("Ship C")
    await expect(d.part("ui-xcc__caption")).to_contain_text("Get started – $0 picked")
    await d.root.get_by_role("radio",name="Bounce").click()
    await expect(d.part("ui-xcc__lead")).to_contain_text("−7.5%")
    await d.root.get_by_role("radio",name=re.compile("Try it free")).click()
    await expect(d.root.get_by_role("button",name="Ship B")).to_be_visible()


async def bracket(d):
    matches=d.part("ui-jbc__match")
    await matches.nth(2).click()
    await expect(d.part("ui-jbc__panel-name")).to_have_text("Quarterfinal 3")
    await expect(d.part("ui-jbc__score").first).to_be_visible(timeout=12000)
    await matches.first.click()
    await expect(d.part("ui-jbc__reason")).to_contain_text("idempotency key")
    await expect(d.part("ui-jbc__sum")).to_contain_text("wins",timeout=19000)
    await matches.last.click()
    await expect(d.part("ui-jbc__panel-name")).to_have_text("Final")
    await expect(d.part("ui-jbc__btn")).to_have_text("Use Idempotency key")


async def causes(d):
    cards=d.root.get_by_role("treeitem")
    await cards.filter(has_text="Cart drops it").click()
    await expect(d.part("ui-rctc__panel-name")).to_have_text("Cart drops it")
    await expect(d.part("ui-rctc__sum")).to_contain_text(re.compile(r"2(?:/5)? ruled out"),timeout=13000)
    await cards.filter(has_text="Stripe errors").click()
    await expect(d.part("ui-rctc__code")).to_contain_text("0 results")
    leaf=cards.filter(has_text="Sent as amount")
    await expect(leaf).to_have_attribute("data-status","confirmed",timeout=13000)
    await leaf.click()
    await expect(d.part("ui-rctc__code")).to_contain_text("percent_off")
    await d.click("Retry from here")
    await expect(d.part("ui-rctc__sum")).to_contain_text(re.compile(r"0(?:/5)? ruled out"))


async def overlaps(d):
    agents=d.part("ui-aomc__agent")
    badges=d.part("ui-aomc__badge")
    await agents.first.click()
    await expect(d.part("ui-aomc__pop")).to_contain_text("Billing emails")
    await badges.first.click()
    await expect(d.part("ui-aomc__pop")).to_contain_text("Three agents are editing")
    await expect(badges.first).to_have_attribute("aria-expanded","true")
    await badges.first.press("Escape")
    await expect(d.part("ui-aomc__pop")).to_have_count(0)
    await agents.nth(1).click()
    await expect(d.part("ui-aomc__pop")).to_contain_text("Pricing page and plan limits")


async def repo(d):
    agents=d.part("ui-rpmc__agent")
    await agents.nth(1).click()
    await expect(agents.nth(1)).to_have_attribute("aria-pressed","true")
    await agents.nth(1).click()
    await expect(agents.nth(1)).to_have_attribute("aria-pressed","false")
    tiles=d.part("ui-rpmc__tile")
    await tiles.first.hover()
    await expect(d.part("ui-rpmc__tip-path")).to_contain_text("layout.tsx")
    await tiles.nth(5).hover()
    await expect(d.part("ui-rpmc__tip-path")).to_contain_text("LoginForm.tsx")
    await expect(d.part("ui-rpmc__sum")).to_contain_text("conflict",timeout=12000)


async def swimlanes(d):
    await d.part("ui-hsc__lane-btn").nth(2).click()
    await expect(d.root.get_by_role("dialog",name="Coder")).to_contain_text("Writes code")
    await d.click("Close")
    await d.part("ui-hsc__node").nth(2).click()
    await expect(d.root.get_by_role("dialog",name="Fix invoice rounding")).to_be_visible()
    await d.click("Close")
    gate=d.root.locator('[data-kind=gate][data-status=waiting]')
    await gate.wait_for(timeout=19000)
    await gate.click()
    await d.root.get_by_role("button",name="Reject",exact=True).click()
    await expect(d.part("ui-hsc__count")).to_have_text("0 of 6")
    await gate.wait_for(timeout=19000)
    await gate.click()
    await d.root.get_by_role("button",name="Approve",exact=True).click()
    await expect(d.part("ui-hsc__count")).to_have_text("5 of 6")
    await expect(d.part("ui-hsc__state")).to_have_text("Done",timeout=6500)


async def sequence(d):
    await d.part("ui-asqc__head-chip").nth(1).click()
    await expect(d.root.get_by_role("dialog",name="Lead",exact=True)).to_contain_text("Claude Opus")
    await d.click("Close")
    msg=d.part("ui-asqc__msg")
    await msg.first.click()
    await expect(d.root.get_by_role("dialog",name="Fix the checkout crash")).to_contain_text("Sent 0:00")
    await d.click("Close")
    third=msg.nth(2)
    await third.click()
    await expect(d.root.get_by_role("dialog",name="Find the cause")).to_contain_text("cart is empty")
    await d.click("Close")
    await expect(d.part("ui-asqc__sum")).to_contain_text("15 messages", timeout=20000)
    label=d.part("ui-asqc__tag").filter(has_text="Build failed").first
    if getattr(d,"mobile",False): await label.tap()
    else: await label.click()
    scope=d.root.page if d.live else d.root
    await expect(scope.get_by_role("dialog",name="Build failed")).to_contain_text("expected 0")


async def thinking(d):
    await d.click("+3 more")
    await expect(d.root.get_by_role("link",name=re.compile("Airbnb"))).to_be_visible()
    await d.click("Show less")
    await expect(d.root.get_by_role("link",name=re.compile("Airbnb"))).to_have_count(0)
    await d.part("ui-thinkc__head").click()
    await expect(d.part("ui-thinkc__head")).to_have_attribute("aria-expanded","false")
    await d.part("ui-thinkc__head").click()
    await expect(d.part("ui-thinkc__head")).to_contain_text("Worked for 7s",timeout=11000)
    await expect(d.root.get_by_text("Finished thinking")).to_be_visible()


async def transit(d):
    bar=d.root.get_by_role("progressbar")
    await expect(bar).to_have_attribute("aria-valuenow",re.compile("[1-9].*"),timeout=4000)
    await d.click("Open")
    await expect(bar).to_have_attribute("aria-label",re.compile("done in 14m 06s"),timeout=24500)
    await expect(bar).to_have_attribute("aria-valuenow","100")
    await expect(bar).to_have_attribute("aria-label",re.compile("left"),timeout=7000)


async def metering(d):
    plot=d.part("ui-mtrc__plot")
    await plot.focus()
    await plot.press("Home")
    await expect(d.part("ui-mtrc__tag")).to_contain_text("1,870")
    await plot.press("ArrowRight")
    await expect(d.part("ui-mtrc__tag-date")).to_have_text("Sep 2")
    await expect(d.part("ui-mtrc__parts")).to_contain_text("Linear")
    await plot.press("End")
    await expect(d.part("ui-mtrc__tag-date")).to_contain_text("Sep 21")
    await plot.press("ArrowLeft")
    await expect(d.part("ui-mtrc__tag-date")).to_contain_text("Sep 20")


async def usage_meter(d):
    for period,total,action in [("Last month","10,000","Add credits"),("7 days","2,140","Upgrade"),("This month","7,420","Upgrade")]:
        await d.root.get_by_role("radio",name=period).click()
        await expect(d.part("ui-umc__big")).to_have_text(total,timeout=3500)
        await expect(d.part("ui-umc__action-text")).to_have_text(action)
    spark=d.part("ui-umc__spark")
    await spark.focus()
    readout = d.part("ui-umc__daily-read")
    await spark.press("ArrowRight")
    await expect(readout).to_have_text(re.compile(r"^[A-Za-z]{3} \d{1,2} ·"))
    first = (await readout.inner_text()).split(" ·")[0]
    following = datetime.strptime(first + " 2000", "%b %d %Y") + timedelta(days=1)
    await spark.press("ArrowRight")
    await expect(readout).to_contain_text(f"{following:%b} {following.day} ·")


async def decision_table(d):
    await d.click("Check Noah Bennett again")
    await expect(d.part("ui-dmnc__result")).to_contain_text("Rule 1 matched")
    await d.click("Check Sofia Marín again")
    await expect(d.part("ui-dmnc__result")).to_contain_text("Rule 5 matched",timeout=4500)
    await expect(d.part("ui-dmnc__result")).to_contain_text("Reject")
    await d.root.locator('[data-row="4"]').click()
    await expect(d.part("ui-dmnc__pop")).to_contain_text("Outside the 14-day window")
    await d.click("Check Theo Laurent again")
    await expect(d.part("ui-dmnc__result")).to_contain_text("Rule 7 matched",timeout=6500)


async def fallback(d):
    models=d.part("ui-fbkc__model")
    await expect(models.first).to_have_attribute("data-status","failed",timeout=7000)
    await models.first.hover()
    await expect(d.part("ui-fbkc__pop").filter(has_text="Too many requests").first).to_be_visible()
    await expect(d.part("ui-fbkc__state")).to_have_text("Answered",timeout=14000)
    await models.nth(2).hover()
    await expect(models.nth(2)).to_contain_text("412 out")
    await expect(d.part("ui-fbkc__summary")).to_contain_text("$0.0027")
    await expect(models.last).to_have_attribute("data-status","skipped")


async def inbox(d):
    if await d.root.get_by_role("radio",name="List").is_visible():
        await d.root.get_by_role("radio",name="List").click()
    migrate=d.root.locator('[data-id="migrate"]')
    migrate_toggle = d.part("ui-aic__card-main").filter(has_text="Migrate users table")
    if await migrate_toggle.get_attribute("aria-expanded") == "false":
        await migrate_toggle.click()
    await migrate.get_by_role("button",name="Reject").click()
    await expect(migrate).to_have_attribute("data-status","failed")
    crm=d.root.locator('[data-id="crm"]')
    crm_toggle = d.part("ui-aic__card-main").filter(has_text="Clean up CRM contacts")
    if await crm_toggle.get_attribute("aria-expanded") == "false":
        await crm_toggle.click()
    await crm.get_by_role("button",name="Retry").click()
    await expect(crm).to_have_attribute("data-status","running")
    if await d.root.get_by_role("radio",name="Board").is_visible():
        await d.root.get_by_role("radio",name="Board").click()
    await expect(crm).to_have_attribute("data-status","done",timeout=9000)
    await expect(crm).to_contain_text("Merged 1,312 duplicates")


async def review_center(d):
    await d.root.get_by_role("button",name=re.compile("^High risk")).click()
    clause=d.root.get_by_role("button",name=re.compile("^Redline"))
    await clause.click()
    await d.root.get_by_role("button",name=re.compile("^Edit(?: E)?$")).click()
    await d.root.get_by_role("textbox").fill("Liability limited to six months of fees.")
    await d.click("Approve with edits")
    await expect(d.part("ui-rvcc__undo-text")).to_contain_text("Approved with edits")
    await d.click("Undo")
    await clause.click()
    await d.click("Reject")
    await d.click("Too risky")
    await expect(d.part("ui-rvcc__undo-text")).to_contain_text("Too risky")
    await d.click("Undo")
    await expect(clause).to_be_visible()


async def org(d):
    noah=d.root.get_by_role("treeitem",name=re.compile("^Noah Bennett"))
    await expect(noah).to_have_attribute("aria-label",re.compile("request waiting"),timeout=6000)
    await noah.click()
    await expect(d.root.get_by_role("dialog")).to_contain_text("Refund €640")
    await d.click("Approve")
    await expect(noah).not_to_have_attribute("aria-label",re.compile("request waiting"))
    mara=d.root.get_by_role("treeitem",name=re.compile("^Mara Lindqvist"))
    await expect(mara).to_have_attribute("aria-label",re.compile("request waiting"),timeout=10500)
    await mara.click()
    await expect(d.root.get_by_role("dialog")).to_contain_text("One flaky test")
    await d.click("Reply")
    await expect(mara).not_to_have_attribute("aria-label",re.compile("request waiting"))


async def router(d):
    if getattr(d, "mobile", False):
        request = d.part("ui-artrc__node").first
        await d.activate(request)
        dialog = d.root.get_by_role("dialog")
        await d.bounds(dialog)
        await d.activate(dialog.get_by_role("button", name="Close"))
        await expect(dialog).to_have_count(0)
        return
    lanes=d.part("ui-artrc__lane")
    mail=d.part("ui-artrc__mail").filter(has_text="Invoice address change")
    await mail.first.click()
    dialog=d.root.get_by_role("dialog")
    await expect(dialog).to_contain_text("our new office")
    await dialog.get_by_role("button",name=re.compile("Send to Sales")).click()
    await dialog.get_by_role("button",name="Close").click()
    await expect(lanes.last).to_contain_text("Invoice address change",timeout=5000)
    agent=lanes.last.locator('[data-kind="agent"]')
    await agent.click()
    await expect(agent).to_have_attribute("aria-pressed","true")
    await agent.click()
    await expect(agent).to_have_attribute("aria-pressed","false")
    await expect(d.part("ui-artrc__sum")).to_contain_text("needs you",timeout=22000)


async def context_window(d):
    files=d.root.get_by_role("button",name=re.compile(r"^Files"))
    await expect(files).to_have_attribute("aria-expanded","false")
    await files.click()
    await d.root.get_by_text("billing.ts",exact=True).hover()
    await d.click("Remove billing.ts")
    await d.part("ui-cwc__head").hover()
    await expect(d.part("ui-cwc__big")).to_have_text("154.3K")
    await d.click("Compact Conversation")
    await expect(d.part("ui-cwc__sr")).to_contain_text("76.1K",timeout=4500)
    await d.part("ui-cwc__head").hover()
    await expect(d.part("ui-cwc__big")).to_have_text(re.compile(r"^(30\.4|76\.1|78\.2)K$"))
    await d.click("New chat")
    await expect(d.part("ui-cwc__big")).to_have_text("175.6K")
    await files.click()
    await d.root.get_by_text("billing.ts",exact=True).hover()
    await expect(d.root.get_by_role("button",name="Remove billing.ts")).to_be_visible()


async def steering(d):
    await d.click("Pause the run")
    await expect(d.part("ui-stc__state")).to_have_text("Paused")
    field=d.root.get_by_role("textbox")
    await field.fill("Discard this suggestion")
    await field.press("Enter")
    await d.click("Remove “Discard this suggestion”")
    await expect(d.part("ui-stc__chip")).to_have_count(0)
    await field.fill("Retain a unique index")
    await field.press("Enter")
    await expect(d.part("ui-stc__chip-text")).to_have_text("Retain a unique index")
    await d.click("Resume the run")
    await expect(d.part("ui-stc__note").filter(has_text="Retain a unique index")).to_contain_text("Picked up",timeout=7500)
    await field.fill("Include the audit table")
    await field.press("Meta+Enter")
    await expect(d.part("ui-stc__note").filter(has_text="Include the audit table")).to_contain_text("Interrupted")


async def chat_composer(d):
    await d.click("Auto")
    await d.root.get_by_role("option",name="Claude Sonnet 5.5").click()
    await d.click("Request approval")
    await d.root.get_by_role("option",name=re.compile("Approve for me")).click()
    await d.click("Work in a folder")
    await d.root.get_by_role("option",name="Research").click()
    await expect(d.root.get_by_role("button",name="Claude Sonnet 5.5")).to_be_visible()
    await expect(d.root.get_by_role("button",name="Research")).to_be_visible()
    await d.click("Voice input")
    await expect(d.part("ui-ccc__heard")).to_contain_text("Draft",timeout=4500)
    await d.click("Use recording")
    await expect(d.root.get_by_role("textbox")).to_have_value(re.compile("Draft"))
    await d.click("Send message")
    await expect(d.root.get_by_role("textbox")).to_have_value("")


async def breakdown(d):
    await d.click("Urgent")
    await expect(d.part("ui-bcc__total")).to_have_text("200 tasks")
    await d.click("Show all")
    await expect(d.part("ui-bcc__total")).to_have_text("212 tasks")
    await d.part("ui-bcc__select-btn").nth(0).click()
    await d.root.get_by_role("option",name="Story points").click()
    await expect(d.part("ui-bcc__total")).to_have_text("654 points")
    await d.part("ui-bcc__select-btn").nth(1).click()
    await d.root.get_by_role("option",name="Team").click()
    await d.part("ui-bcc__select-btn").nth(2).click()
    await d.root.get_by_role("option",name="None",exact=True).click()
    await expect(d.root.get_by_role("button",name="Design: 116 points")).to_be_visible()
    await d.click("Design: 116 points")
    await expect(d.part("ui-bcc__tooltip")).to_contain_text("116")


async def ai_answer(d):
    await expect(d.part("ui-ansc__label-text")).to_have_text("Writing",timeout=5500)
    # Streaming text moves the Stop control vertically while the answer wraps.
    await d.root.get_by_role("button",name="Stop",exact=True).press("Enter")
    await expect(d.part("ui-ansc__status")).to_contain_text("Stopped")
    await d.click("Regenerate")
    await expect(d.part("ui-ansc__label-text")).to_have_text("Writing",timeout=4500)
    await expect(d.part("ui-ansc__follow-item").first).to_be_visible(timeout=9500)
    await d.click("Compare the houses with the hotel")
    await expect(d.part("ui-ansc__question")).to_have_text("Compare the houses with the hotel")
    await expect(d.part("ui-ansc__follow-item").first).to_be_visible(timeout=9500)
    await d.part("ui-ansc__cite").first.hover()
    await expect(d.part("ui-ansc__pop")).to_contain_text("airbnb.com")
    await d.root.page.keyboard.press("Escape")
    await d.click("Good answer")
    await expect(d.root.get_by_role("button",name="Good answer")).to_have_attribute("aria-pressed","true")


async def gates(d):
    await d.click("Next request")
    await expect(d.part("ui-gatec__card-action").first).to_have_text("Email 1,284 trial users")
    await d.click("Full context")
    await expect(d.part("ui-gatec__more")).to_have_attribute("aria-expanded","true")
    await d.click("Edit")
    field=d.root.get_by_role("textbox",name="Edit message")
    await field.fill("Keep the current price through December.")
    await d.click("Approve with changes")
    row=d.part("ui-gatec__row").filter(has_text="Email 1,284 trial users").first
    await row.get_by_role("button").click()
    await expect(row).to_contain_text("Keep the current price through December.")


async def running_now(d):
    await d.click("Pause Ingest pipeline")
    ingest=d.part("ui-rnc__row").filter(has_text="Ingest pipeline")
    await expect(ingest).to_contain_text("Paused")
    await d.click("Open Refund review")
    await expect(d.root.get_by_role("button",name="Pause Refund review")).to_be_visible()
    await d.click("Resume Ingest pipeline")
    await d.click("Resume Dependency upgrade")
    await expect(d.root.get_by_role("button",name="Pause Dependency upgrade")).to_be_visible()
    await d.part("ui-rnc__trigger").click()
    await expect(d.part("ui-rnc__trigger")).to_have_attribute("aria-expanded","false")
    await d.part("ui-rnc__trigger").click()
    await expect(d.root.get_by_role("button",name="Pause Refund review")).to_be_visible()


async def commit_trail(d):
    await d.click("Switch branch: main")
    await d.root.get_by_role("menuitemradio",name="invoice-pdf").click()
    await expect(d.part("ui-cmtc__count")).to_have_text("3 commits")
    first=d.part("ui-cmtc__row").first
    await first.click()
    await expect(first).to_have_attribute("aria-expanded","true")
    detail=d.part("ui-cmtc__details").first
    await expect(detail).to_contain_text("d7a90c4")
    await detail.get_by_role("button",name="Copy hash").click()
    await d.click("Switch branch: invoice-pdf")
    await d.root.get_by_role("menuitemradio",name="tax-rates").click()
    await expect(d.part("ui-cmtc__count")).to_have_text("2 commits")
    await expect(d.part("ui-cmtc__row").first).to_contain_text("Cache tax rates")


async def tool_access(d):
    await d.root.get_by_role("tab",name="Researcher").click()
    await d.click("Web search, used")
    await d.root.get_by_role("button",name=re.compile("linear pricing per seat")).click()
    await expect(d.part("ui-tamc__code").first).to_contain_text("linear pricing per seat")
    await d.click("Edit input")
    field=d.root.get_by_role("textbox",name="Input to replay with")
    await field.fill('{"query":"custom pricing"}')
    await d.click("Run")
    await expect(d.part("ui-tamc__call").first).to_contain_text("custom pricing")
    await expect(d.part("ui-tamc__panel-sum")).to_have_text("3 calls")
    await d.click("Back to the map")
    await expect(d.root.get_by_role("button",name=re.compile("^Web search, .*3 calls"))).to_be_visible()
    await d.root.get_by_role("tab",name="Writer").click()
    await expect(d.part("ui-tamc__task")).to_contain_text("three plans")


async def radar(d):
    stripe=d.root.get_by_role("radio",name=re.compile("Stripe v2.*Moves"))
    await expect(stripe).to_be_visible(timeout=11000)
    await stripe.click()
    await expect(stripe).to_have_attribute("aria-checked","true")
    row=d.part("ui-crc__row").filter(has=d.root.page.locator('[title="tests/checkout.spec.ts"]')).locator('xpath=self::*[@data-state="conflict"]')
    await expect(row).to_be_visible(timeout=11000)
    await row.click()
    retry=d.root.get_by_role("radio",name=re.compile("Retries Adds a case"))
    await retry.click()
    await expect(d.root.get_by_role("button",name="Merge 3 branches")).to_be_enabled()


async def decision_tree(d):
    await d.click("Ship a hotfix")
    await expect(d.part("ui-dctc__hint")).to_contain_text("Then")
    await d.click("After the tests")
    await expect(d.part("ui-dctc__out")).to_contain_text("Approved")
    await expect(d.part("ui-dctc__of")).to_have_text("1 of 2",timeout=7000)
    await d.click("Other")
    field=d.root.get_by_role("textbox")
    await field.fill("Please verify the invoice first")
    await field.press("Enter")
    await expect(d.part("ui-dctc__tree")).to_contain_text(re.compile("Sent|Please verify",re.I))


async def guardrail(d):
    await d.click("Allow once")
    await expect(d.part("ui-gdfc__examples")).to_contain_text("Allowed by you")
    await d.root.get_by_role("radio",name="1h",exact=True).click()
    await d.part("ui-gdfc__row").first.click()
    await expect(d.part("ui-gdfc__panel")).to_contain_text("Slack")
    await d.part("ui-gdfc__row").nth(2).click()
    await expect(d.part("ui-gdfc__panel")).to_contain_text("Card number")
    await d.root.get_by_role("radio",name="7d",exact=True).click()
    await d.part("ui-gdfc__row").last.click()
    await expect(d.part("ui-gdfc__panel")).to_contain_text("Unchanged")


async def workbench(d):
    await d.click("budget-q4.xlsx – details")
    await expect(d.root.get_by_role("dialog")).to_contain_text("Excel spreadsheet")
    await d.root.page.keyboard.press("Escape")
    await d.click("vendor-contract.pdf – details")
    await expect(d.root.get_by_role("dialog")).to_contain_text("1.2 MB")
    await d.root.page.keyboard.press("Escape")
    await expect(d.part("ui-awbc__work")).to_contain_text("Booking Tue",timeout=10000)
    await d.click("Google Calendar – details")
    await expect(d.root.get_by_role("dialog")).to_contain_text("Read")


async def agent_trail(d):
    patch=d.part("ui-atrc__step").nth(2)
    await d.part("ui-atrc__row").nth(2).click()
    await expect(d.part("ui-atrc__row").nth(2)).to_have_attribute("aria-expanded","false")
    await d.part("ui-atrc__row").nth(2).click()
    await expect(patch).to_contain_text("Running the test suite",timeout=8500)
    badge=d.root.get_by_role("button",name="Needs you",exact=True)
    await expect(badge).to_be_visible(timeout=29000)
    await badge.click()
    await d.click("Approve")
    await expect(d.part("ui-atrc__step").last).to_contain_text("Opening")


async def agent_timing(d):
    first=d.part("ui-atgc__hand").filter(has=d.root.page.locator("svg")).first
    await first.hover()
    await expect(d.part("ui-atgc__tip")).to_contain_text("Fix the cart total bug")
    await d.part("ui-atgc__title").hover()
    second=d.root.locator('[aria-label^="Lead handed"]' if d.live else '[data-track][aria-label^="Lead handed"]').first
    await expect(second).to_be_visible(timeout=7500)
    await second.hover()
    await expect(d.part("ui-atgc__tip")).to_contain_text("Fix rounding in cart.ts")


async def agent_findings(d):
    await d.part("ui-afc__agent").nth(3).click()
    await expect(d.part("ui-afc__feed")).to_contain_text("Constant could be immutable")
    await d.part("ui-afc__agent").first.click()
    await expect(d.part("ui-afc__chip")).to_contain_text("Auditor")
    await expect(d.part("ui-afc__feed")).to_contain_text("Reentrancy in withdraw",timeout=7000)
    await d.click("Show all agents")
    await expect(d.part("ui-afc__chip")).to_have_count(0)
    await expect(d.part("ui-afc__feed")).to_contain_text("Fuzzer",timeout=8000)


async def state_machine(d):
    await d.part("ui-asmc__state").first.click()
    await expect(d.root.get_by_role("dialog")).to_contain_text("Works out the next")
    await d.root.page.keyboard.press("Escape")
    await d.part("ui-asmc__count").first.click()
    await expect(d.root.get_by_role("dialog")).to_contain_text("Recalling memory")
    await d.root.page.keyboard.press("Escape")
    edge = d.root.get_by_role("button", name=re.compile("^found notes:"))
    await expect(edge).to_have_accessible_name(re.compile("1 time"), timeout=10000)
    # An active edge uses a different palette entry. Its hit box must stay at its graph coordinate.
    assert await edge.evaluate("""edge => {
        const track = edge.parentElement.parentElement.getBoundingClientRect();
        const box = edge.getBoundingClientRect();
        return parseFloat(getComputedStyle(edge).width) < 40 &&
            box.left >= track.left - 1 && box.right <= track.right + 1;
    }""")
    # Open the state before the short approval window so animation time is available to both browsers.
    await d.part("ui-asmc__state").nth(3).click()
    reject = d.root.get_by_role("dialog").get_by_role("button", name="Reject")
    await reject.wait_for(timeout=19500)
    # Reset replaces the entire diagram and starts its timer again.
    await d.root.evaluate("""root=>{
        root.dataset.observedRewind='';
        const observer=new MutationObserver(()=>{
            const moves=root.querySelector('.ui-asmc__moves,[data-part~="ui-asmc__moves"]');
            if(moves?.textContent==='0 transitions'){
                root.dataset.observedRewind='true';
                observer.disconnect();
            }
        });
        observer.observe(root,{childList:true,subtree:true,characterData:true});
    }""")
    await reject.press("Enter")
    await expect(d.root).to_have_attribute("data-observed-rewind","true")


async def agent_loop(d):
    await d.part("ui-alpc__step").first.click()
    await expect(d.root.get_by_role("dialog")).to_contain_text("Planner")
    await d.click("Close")
    await d.part("ui-alpc__art").first.click()
    await expect(d.root.get_by_role("dialog")).to_contain_text("iPhone")
    await d.root.page.keyboard.press("Escape")
    await expect(d.part("ui-alpc__count-n").first).to_have_text("1×",timeout=11500)
    await d.part("ui-alpc__count").first.click()
    await expect(d.root.get_by_role("dialog")).to_contain_text("Build")


async def reasoning(d):
    search=d.part("ui-rsc__kind").first
    await search.click()
    await expect(search).to_have_attribute("aria-pressed","true")
    grok=d.part("ui-rsc__model-btn").nth(1)
    await grok.click()
    await expect(grok).to_have_attribute("aria-expanded","true")
    await expect(d.part("ui-rsc__md-note").filter(has_text="comparing numbers")).to_be_visible()
    await d.click("Searched 24 sources")
    await expect(d.part("ui-rsc__sources")).to_have_attribute("aria-expanded","true")
    await d.click("Steps")
    await expect(d.part("ui-rsc__toggle")).to_have_attribute("aria-expanded","true")
    await expect(d.part("ui-rsc__step-label").filter(has_text="Compared the limits")).to_be_visible(timeout=6500)


async def agent_handoff(d):
    await d.part("ui-ahc__agent").first.click()
    await expect(d.root.get_by_role("dialog")).to_be_visible()
    await d.click("Close")
    card=d.part("ui-ahc__card").filter(has_text="Support macro for refunds").first
    await card.locator("button").first.click()
    await card.get_by_role("button",name="2 edge cases").click()
    await expect(card).to_contain_text("long tail")
    await card.get_by_role("button",name="Add back").click()
    await expect(card.locator("button").first).to_contain_text("2 edge cases")
    await expect(d.part("ui-ahc__lane-n").first).to_have_text("4",timeout=9000)


async def agent_graph(d):
    await d.root.get_by_role("button",name=re.compile("^Orchestrator, agent")).click()
    await expect(d.root.get_by_role("dialog")).to_contain_text("Ship the new pricing page")
    await d.click("Close")
    await d.root.get_by_role("button",name=re.compile("^Researcher, agent")).click()
    await expect(d.root.get_by_role("dialog")).to_contain_text("Web search",timeout=8500)
    await d.root.page.keyboard.press("Escape")
    await expect(d.root.get_by_role("dialog")).to_have_count(0)


async def waterfall(d, cost):
    prefix = "ui-cwfc" if cost else "ui-trwc"
    if cost:
        await d.click("Tokens")
        await expect(d.root.get_by_role("button", name="Tokens")).to_have_attribute("aria-pressed","true")
    first = d.root.get_by_role("treeitem", name=re.compile("^Plan the (report|launch),"))
    await first.click()
    panel = d.root.get_by_role("region" if cost else "dialog", name=re.compile("Plan the"))
    await expect(panel).to_contain_text("five big providers" if cost else "pricing page")
    if cost:
        await d.click("Cost")
        await d.part(prefix+"__top").click()
    else:
        await d.click("Close details")
    researcher = d.root.get_by_role("treeitem",name=re.compile("^Researcher,"))
    await expect(researcher).to_have_attribute("aria-expanded","true")
    await researcher.locator(".ui-cwfc__chev, .ui-trwc__chev, [data-part$=__chev]").click()
    await expect(researcher).to_have_attribute("aria-expanded","false")
    await researcher.locator(".ui-cwfc__chev, .ui-trwc__chev, [data-part$=__chev]").click()
    await expect(d.root.get_by_role("treeitem",name=re.compile("^web_search,")).first).to_be_visible()
    if not cost:
        final = d.root.get_by_role("treeitem", name=re.compile("^Orchestrator,.*Done", re.I))
        await expect(final).to_be_visible(timeout=20000)
        # Narrow previews put these metrics in the row label. Check each visible desktop amount.
        assert await d.part("ui-trwc__tag").evaluate_all("""tags=>tags.every(tag=>{
            if (!tag.offsetWidth) return true;
            const track=tag.parentElement.getBoundingClientRect();
            const amount=tag.firstElementChild.getBoundingClientRect();
            return amount.left>=track.left-1 && amount.right<=track.right+1;
        })""")



async def voice(d):
    await d.click("Pause")
    await expect(d.root.get_by_role("status")).to_have_text("Paused")
    await d.click("Call settings")
    option = d.root.get_by_role("menuitemcheckbox",name="Show transcript")
    await option.click()
    await expect(d.part("ui-vsnc__words")).to_be_hidden()
    await option.click()
    await d.root.get_by_role("menuitemcheckbox",name="600 ms").click()
    await expect(d.part("ui-vsnc__bar")).to_have_attribute("aria-label",re.compile("600 ms budget"))
    await d.root.page.keyboard.press("Escape")
    legend=d.part("ui-vsnc__legend-item")
    await legend.nth(2).focus()
    await expect(d.part("ui-vsnc__seg").nth(1)).to_have_attribute("data-dim",re.compile(".*"))
    await d.click("Resume")
    await expect(d.part("ui-vsnc__turn")).to_have_text("Turn 6",timeout=6500)
    await expect(d.root.get_by_role("status")).to_have_text("Speaking",timeout=7000)
    marker=d.root.get_by_role("button",name=re.compile("Answered in 625 ms"))
    await marker.focus()
    await expect(d.part("ui-vsnc__tag")).to_contain_text("34%")
    await d.click("Barge in")
    await expect(d.root.get_by_role("status")).to_have_text("Listening",timeout=6000)


async def flame_graph(d):
    researcher=d.root.get_by_role("treeitem",name=re.compile("^Researcher,")).first
    await researcher.hover()
    await expect(d.part("ui-afgc__tip")).to_contain_text("gpt-5")
    await researcher.click()
    await expect(d.part("ui-afgc__crumbs")).to_contain_text("Researcher")
    search=d.root.get_by_role("searchbox")
    compact = await d.root.get_by_role("button", name="Search blocks", exact=True).is_visible()
    if compact:
        await d.root.get_by_role("button", name="Search blocks", exact=True).click()
    await search.fill("notion")
    await expect(d.part("ui-afgc__count")).to_be_visible()
    await expect(d.part("ui-afgc__count")).to_contain_text("4")
    await d.root.get_by_role("button", name="Clear search").click()
    await expect(search).to_have_value("")
    if compact:
        await d.root.get_by_role("button", name="Close search").click()
        await expect(search).to_have_count(0)
    await d.root.get_by_role("radio",name="Cost").click()
    await d.root.get_by_role("button",name="Run",exact=True).click()
    await expect(d.part("ui-afgc__crumbs")).not_to_contain_text("Researcher")


async def plan_actual(d):
    row=d.root.get_by_role("listitem",name=re.compile("^Read the brief:"))
    await row.hover()
    await expect(row).to_have_attribute("data-focus","")
    await expect(row).to_have_attribute("data-status","done",timeout=5500)
    await expect(row).to_contain_text("−4s")
    second=d.root.get_by_role("listitem",name=re.compile("^Draft the copy:"))
    await second.focus()
    await expect(second).to_have_attribute("data-focus","")
    await expect(second).to_contain_text("$")
    await expect(second).to_have_attribute("data-status","done",timeout=10000)
    await expect(second).to_contain_text("+12s")


async def lanes(d):
    await d.root.get_by_role("button",name=re.compile("^Researcher: Competitor pricing")).press("Enter")
    await expect(d.root.get_by_role("tooltip")).to_contain_text("Checked 6 competitors")
    await d.root.get_by_role("button",name=re.compile("^Ops: Rotate API keys")).press("Enter")
    await expect(d.root.get_by_role("dialog")).to_contain_text("production Stripe")
    await d.click("Reject")
    await d.root.get_by_role("button",name=re.compile("^Ops: Rotate API keys")).press("Enter")
    await expect(d.root.get_by_role("tooltip")).to_contain_text("Failed")
    await expect(d.root.get_by_role("button",name=re.compile("Review pricing copy"))).to_be_visible(timeout=12500)


async def run_controls(d):
    field=d.root.locator("textarea")
    await d.click("Permissions: Ask first")
    await d.root.get_by_role("menuitemradio",name=re.compile("Full access")).click()
    await field.fill("Include the train fare")
    await d.root.get_by_role("button", name="Queue", exact=True).click()
    await expect(d.part("ui-rclc__queue")).to_contain_text("#2")
    await field.fill("Stay near the station")
    await d.root.get_by_role("button", name="Steer", exact=True).click()
    await expect(d.part("ui-rclc__steer").last).to_have_text("Stay near the station")
    await field.press("Escape")
    await expect(d.part("ui-rclc__state").last).to_have_text("Stopped")
    await d.click("Resume")
    await expect(d.part("ui-rclc__state").last).to_contain_text("Writing")
    await d.click("Remove “Include the train fare”")
    await expect(d.part("ui-rclc__queued")).to_have_count(1)


async def decision_card(d):
    await d.click("Next decision")
    await expect(d.part("ui-dcc__q")).to_have_text("Which empty state for the dashboard?")
    await d.click("Next decision")
    await d.click("Later")
    await expect(d.part("ui-dcc__task")).to_have_text("3 decisions waiting")
    await d.click("Show")
    await d.root.get_by_role("option",name=re.compile("Approve")).click()
    await expect(d.part("dc-demo__text")).to_have_text("Approved – on it.")
    await expect(d.part("ui-dcc__count")).to_have_text("2 of 2")
    field=d.part("ui-dcc__input")
    await field.fill("Show a sample invoice"); await field.press("Enter")
    await expect(d.part("dc-demo__text")).to_contain_text("sample invoice")


async def fan_grid(d):
    grid=d.part("ui-fogc__grid");await grid.focus();await grid.press("Home")
    await expect(d.part("ui-fogc__tip")).to_contain_text("northwind.io")
    await grid.press("Enter");await grid.press("ArrowRight")
    await expect(d.part("ui-fogc__tip")).to_contain_text("bluewind.com")
    await grid.press("Escape")
    await expect(d.part("ui-fogc__tip")).to_have_count(0)
    failed=d.part("ui-fogc__key").last;await failed.click()
    await expect(failed).to_have_attribute("aria-pressed","true")
    retry=d.root.get_by_role("button",name="Retry failed")
    await retry.click(timeout=18000)
    await expect(retry).to_have_count(0)


async def model_router(d):
    await d.root.get_by_role("radio",name="Cost").click()
    await expect(d.part("ui-mrc__price")).to_contain_text("$0.0026")
    await d.click("Revert")
    await expect(d.part("ui-mrc__price")).to_contain_text("$0.0046")
    await d.root.get_by_role("radio",name="Quality").click()
    await d.click("Retry on:")
    await d.root.get_by_role("menuitemradio",name=re.compile("Grok 5 Fast")).click()
    await expect(d.root.get_by_role("button",name="Retry on: Grok 5 Fast")).to_be_visible()
    await d.click("Deploy policy")
    await expect(d.part("ui-mrc__status")).to_contain_text("v15")
    await expect(d.part("ui-mrc__status")).to_contain_text("Deployed")


async def monitor(d):
    await d.click("Pause")
    await expect(d.part("ui-agmc__state")).to_contain_text("Paused")
    await d.click("Fold away")
    await expect(d.part("ui-agmc__icon")).to_have_attribute("aria-expanded","false")
    await d.part("ui-agmc__icon").click()
    await d.click("Resume")
    button=d.root.get_by_role("button",name=re.compile("Collected 14 issues.*details"))
    await button.click(timeout=7000)
    await expect(d.root.get_by_role("dialog")).to_contain_text("9 features")
    await d.part("ui-agmc__info-close").click()
    await d.click("Cancel")
    await expect(d.part("ui-agmc__state")).to_contain_text("Cancelled")


async def fleet(d):
    cards = d.part("ui-agfc__sub")
    await expect(cards.first).to_be_visible()
    row_offsets = "cards => cards.map(card => card.offsetTop - cards[0].offsetTop)"
    before = await cards.evaluate_all(row_offsets)
    await cards.filter(has_text="Writer").first.press("Enter")
    await expect(d.root.get_by_role("dialog")).to_contain_text("friendly")
    assert await cards.evaluate_all(row_offsets) == before, "Opening task details shifted the team cards"
    await d.click("Approve")
    await expect(d.part("ui-agfc__sub").filter(has_text="Writer").first).to_contain_text("Done",timeout=8500)
    await d.click("Release manager")
    await d.part("ui-agfc__sub").filter(has_text="iOS build").first.press("Enter")
    await expect(d.part("ui-agfc__ask")).to_contain_text("certificate")
    await d.click("Retry")
    await expect(d.part("ui-agfc__sub").filter(has_text="iOS build").first).to_contain_text("Running",timeout=5000)


async def agent_tree(d):
    root=d.root.get_by_role("button",name=re.compile("^Fold the sub-agents of Orchestrator"))
    await root.click(timeout=6500)
    await expect(d.part("ui-agtc__name").filter(has_text="Researcher")).to_be_hidden()
    await d.root.get_by_role("button",name=re.compile("sub-agents of Orchestrator")).click()
    await expect(d.part("ui-agtc__name").filter(has_text="Researcher")).to_be_visible()
    gate=d.root.get_by_role("button",name=re.compile("needs you"))
    await gate.click(timeout=12000)
    await expect(d.root.get_by_role("dialog")).to_contain_text("plan names")
    await d.click("Approve")
    await expect(d.root.get_by_role("dialog")).to_have_count(0)


async def metro(d):
    line=d.root.get_by_role("button",name=re.compile("^Coder line,"));await line.click()
    await expect(d.root.get_by_role("dialog")).to_contain_text("GPT-5.5 Codex")
    await d.root.page.keyboard.press("Escape")
    await d.root.get_by_role("button",name=re.compile("^Question, Researcher line")).press("Enter")
    await expect(d.root.get_by_role("dialog")).to_contain_text("BIL-482")
    await d.part("ui-ammc__card-close").click()
    await expect(d.root.get_by_role("dialog")).to_have_count(0)


async def relay(d):
    await d.click("Pause")
    await d.root.get_by_role("button",name=re.compile("^Writer, Author")).click()
    await expect(d.root.get_by_role("dialog")).to_contain_text("GPT-5")
    await d.click("Jump to")
    await expect(d.part("ui-hrc__status")).to_have_text("Paused at 5.1s")
    await d.click("Restart")
    await expect(d.part("ui-hrc__status")).to_contain_text("Triage")
    await expect(d.part("ui-hrc__status")).to_contain_text("Researcher",timeout=7000)


async def diff_timeline(d):
    chart=d.part("ui-dtlc__main");await chart.focus();await chart.press("Home")
    await expect(d.part("ui-dtlc__tip")).to_contain_text("LandingPage")
    await chart.press("ArrowRight")
    await expect(d.part("ui-dtlc__tip")).to_contain_text("0:14")
    await chart.press("End")
    await expect(d.part("ui-dtlc__tip")).to_contain_text("hero.test.tsx")
    await chart.press("Escape")
    await expect(d.part("ui-dtlc__tip")).not_to_contain_text("hero.test.tsx") if d.live else await expect(d.part("ui-dtlc__tip")).to_have_count(0)


async def rate_limit(d):
    await d.click("Add run")
    new=d.root.get_by_role("slider",name="New run")
    await new.focus();await new.press("ArrowRight")
    await d.root.get_by_role("button",name="Edit New run").press("Enter")
    editor=d.part("ui-rlpc__editor")
    await editor.locator("input").first.fill("Invoice export")
    await d.click("Done")
    await expect(d.root.get_by_role("slider",name="Invoice export")).to_be_visible()
    await d.click("Spread out")
    await d.root.get_by_role("button",name="Remove Invoice export").press("Enter")
    await expect(d.part("ui-rlpc__sub")).to_contain_text("4 runs")


async def memory_graph(d):
    pref=d.root.get_by_role("button",name=re.compile("^Prefers short answers,"))
    await pref.click();switch=d.root.get_by_role("switch",name="Use this memory");await switch.click()
    await expect(switch).to_have_attribute("aria-checked","false")
    await d.root.page.keyboard.press("Escape");await pref.click();await expect(switch).to_have_attribute("aria-checked","false")
    await d.click("Forget")
    await expect(d.part("ui-mgc__sum")).to_contain_text("3 memories")
    await d.root.get_by_role("button",name=re.compile("^GitHub,")).click()
    await expect(d.root.get_by_role("switch",name="Allow access")).to_be_visible()


async def token_flow(d):
    await d.root.get_by_role("radio",name="Cost in dollars").click()
    await expect(d.part("ui-tflc__big")).to_contain_text("$")
    await d.root.get_by_role("button",name=re.compile("^Tool results,")).click()
    await expect(d.root.get_by_role("dialog")).to_contain_text("Claude Sonnet 5.5")
    await d.root.page.keyboard.press("Escape")
    await d.root.get_by_role("radio",name="Tokens").click()
    await d.root.get_by_role("button",name=re.compile("^GPT-5.5,")).click()
    await expect(d.root.get_by_role("dialog")).to_contain_text("Answer delivered")


async def collaboration_stream(d):
    await d.click("Open pricing-table.csv")
    await expect(d.root.get_by_role("dialog")).to_contain_text("Linear")
    await d.click("Close preview")
    await d.click("Name an agent")
    await d.root.get_by_role("option",name=re.compile("Writer")).click()
    field=d.part("ui-crsc__field")
    await field.fill("Please check the annual prices")
    await field.press("Enter")
    await expect(d.part("ui-crsc__msg").filter(has_text="Please check the annual prices").first).to_be_visible()
    await d.root.get_by_role("button",name="You",exact=True).click()
    await expect(d.part("ui-crsc__msg").filter(has_text="Please check the annual prices").first).to_be_visible()


async def cursors(d):
    await d.root.get_by_role("tab",name="Table").click()
    await expect(d.part("ui-acuc__table")).to_contain_text("Email the waitlist")
    follow = d.root.get_by_role("button",name=re.compile(r"^Follow Planner"))
    await follow.click()
    await expect(d.root.get_by_role("button",name=re.compile(r"^Stop following Planner"))).to_have_attribute("aria-pressed","true")
    await expect(d.part("ui-acuc__ins").filter(has_text="Nov 10").first).to_be_visible(timeout=19000)
    await d.click("Accept all")
    await expect(d.part("ui-acuc__table")).to_contain_text("Nov 10")
    await expect(d.part("ui-acuc__del").filter(has_text="Nov 12")).to_have_count(0)
    await expect(d.part("ui-acuc__table")).to_contain_text("Press kit",timeout=10000)
    await expect(d.part("ui-acuc__table")).to_contain_text("Partner email",timeout=6000)
    await d.root.get_by_role("tab",name="Doc").click()
    await expect(d.part("ui-acuc__text")).to_contain_text("Pulse 2.0")
    edit=d.part("ui-acuc__ins").filter(has_text="Nov 10").first
    await expect(edit).to_be_visible(timeout=8000)
    await edit.focus()
    suggestion=d.root.get_by_role("dialog",name="Suggestion from Coder")
    await expect(suggestion).to_contain_text("Matches the launch calendar")
    await suggestion.get_by_role("button",name="Reject").click()
    await expect(d.part("ui-acuc__code")).to_contain_text("second week of November")
    await expect(d.part("ui-acuc__code").locator("ins,del")).to_have_count(0)
    note=d.root.get_by_role("button",name=re.compile("^Comment from Coder"))
    await note.click()
    reply = d.root.get_by_role("textbox", name="Reply to Coder")
    comment = reply.locator('xpath=ancestor::*[contains(@class,"ui-acuc__pin-body") or contains(@data-part,"ui-acuc__pin-body")][1]')
    text = comment.locator('.ui-acuc__note-text,[data-part~="ui-acuc__note-text"]')
    original = await text.inner_text()
    for message in ["Ready for review.", "Please confirm the November release date before sending the final copy. " * 6]:
        await reply.fill(message)
        await reply.press("Enter")
        await expect(reply).to_have_value("")
        await expect(text).to_have_text(original)
    await comment.get_by_role("button",name="Resolve",exact=True).click()
    await expect(note).to_have_count(0)


async def context_map(d):
    await d.part("ui-cmpc__agent").click()
    await d.part("ui-cmpc__option").filter(has_text="Support triage").click()
    await expect(d.part("ui-cmpc__limit")).to_have_text("128k")
    before=d.root.get_by_role("button",name="Before",exact=True)
    await expect(before).to_be_visible(timeout=27000)
    await before.click()
    await expect(before).to_have_attribute("aria-pressed","true")
    after=d.root.get_by_role("button",name="After",exact=True)
    await after.click()
    await expect(after).to_have_attribute("aria-pressed","true")
    await expect(d.part("ui-cmpc__fates").last).to_contain_text("summarized")
    tile=d.part("ui-cmpc__tile").filter(has_text="Support playbook").first
    await tile.hover()
    await expect(d.part("ui-cmpc__tip-name")).to_have_text("Support playbook")


async def deep_research(d):
    target=d.part("ui-rshc__sec").filter(has_text="What to recommend")
    await target.hover()
    await target.get_by_role("button",name="Dig deeper into What to recommend").click()
    await expect(target).to_contain_text("Deeper")
    await expect(d.part("ui-rshc__src").filter(has_text="Notion AI in Business")).to_be_visible(timeout=8000)
    await d.click("Stop")
    await expect(d.part("ui-rshc__state")).to_have_text("Stopped")
    for title,quote in [("Billing for AI products","platform fee"),("AI credits on every plan","each month")]:
        src=d.part("ui-rshc__src").filter(has_text=title)
        await src.click()
        await expect(d.part("ui-rshc__quote")).to_contain_text(quote)
        await src.press("Escape")
        await d.part("ui-rshc__mark").hover()
        await expect(d.part("ui-rshc__pop")).to_have_count(0)


async def calls_network(d):
    search=d.root.get_by_role("searchbox")
    await search.fill("github.search_code")
    row=d.part("ui-tcnc__row").filter(has_text="round( in billing/").first
    await row.click()
    await expect(d.part("ui-tcnc__panel-body")).to_contain_text("acme/billing")
    await d.root.get_by_role("tab",name="Response").click()
    await expect(d.part("ui-tcnc__panel-body")).to_contain_text("billing/totals.ts")
    await d.root.get_by_role("tab",name="Timing").click()
    await expect(d.part("ui-tcnc__panel-body")).to_contain_text("Tool exec")
    await d.root.get_by_role("tab",name="Retries").click()
    await expect(d.part("ui-tcnc__panel-body")).to_contain_text("first try")
    await d.part("ui-tcnc__close").click()
    await search.fill("")
    await d.root.get_by_role("radio",name=re.compile("^LLM")).click()
    await expect(d.part("ui-tcnc__row").first).to_have_attribute("data-kind","llm")

    await d.root.get_by_role("radio",name=re.compile("^Retries")).click()
    retried=d.part("ui-tcnc__row").filter(has_text="draft the changelog")
    await expect(retried).to_be_visible(timeout=65000)
    await retried.click()
    await d.root.get_by_role("tab",name=re.compile("^Retries")).click()
    await expect(d.part("ui-tcnc__panel-body")).to_contain_text("Too Many Requests")
    await expect(d.part("ui-tcnc__panel-body")).to_contain_text("Went through",timeout=16000)


SCENARIOS = {
    "agent-checkpoints": checkpoints,
    "agent-cursors": cursors,
    "agent-findings": agent_findings,
    "agent-flame-graph": flame_graph,
    "agent-fleet": fleet,
    "agent-graph": agent_graph,
    "agent-handoff": agent_handoff,
    "agent-inbox": inbox,
    "agent-issue-stack": issues,
    "agent-lanes": lanes,
    "agent-ledger": ledger,
    "agent-loop": agent_loop,
    "agent-metro-map": metro,
    "agent-monitor": monitor,
    "agent-org-chart": org,
    "agent-overlap-map": overlaps,
    "agent-recap": recap,
    "agent-router": router,
    "agent-sequence": sequence,
    "agent-state-machine": state_machine,
    "agent-steering": steering,
    "agent-time-split": split,
    "agent-timing": agent_timing,
    "agent-trail": agent_trail,
    "agent-tree": agent_tree,
    "agent-workbench": workbench,
    "ai-answer": ai_answer,
    "approval-card": approval,
    "approval-gates": gates,
    "autonomy-dial": dial,
    "away-summary": away,
    "billing-schedule": billing,
    "breakdown-chart": breakdown,
    "chat-composer": chat_composer,
    "cited-answer": citations,
    "collaboration-stream": collaboration_stream,
    "combobox": combo,
    "command-menu": command,
    "comments-panel": comments,
    "commit-trail": commit_trail,
    "compact-breakdown": compact,
    "conflict-radar": radar,
    "context-compaction": compact_context,
    "context-map": context_map,
    "context-window": context_window,
    "cost-waterfall": lambda d: waterfall(d, True),
    "date-range-picker": date_range,
    "decision-card": decision_card,
    "decision-table": decision_table,
    "decision-tree": decision_tree,
    "deep-research-progress": deep_research,
    "delegate-board": delegate,
    "diff-timeline": diff_timeline,
    "experiment-card": experiment,
    "fallback-chain": fallback,
    "fan-out-grid": fan_grid,
    "flow-builder": flow,
    "guardrail-funnel": guardrail,
    "handoff-relay": relay,
    "handoff-swimlanes": swimlanes,
    "integration-picker": integrations,
    "integration-settings": settings,
    "judge-bracket": bracket,
    "kpi-chart": kpi,
    "latency-range": lambda d: sensors(d, 'ui-ltrc'),
    "memory-graph": memory_graph,
    "memory-panel": memories,
    "metering-chart": metering,
    "model-picker": model,
    "model-router": model_router,
    "model-usage": usage,
    "parallel-attempts": attempts,
    "permission-request": permission,
    "plan-vs-actual": plan_actual,
    "project-card": projects,
    "prompt-library": prompts,
    "rate-limit-planner": rate_limit,
    "reasoning-summary": reasoning,
    "repo-map": repo,
    "review-center": review_center,
    "root-cause-tree": causes,
    "run-controls": run_controls,
    "run-transit": transit,
    "run-window": window,
    "running-now": running_now,
    "scheduled-runs": schedule,
    "setup-guide": setup,
    "stat-card": lambda d: trends(d, True),
    "thinking-state": thinking,
    "toaster": toast,
    "token-budget": lambda d: sensors(d, 'ui-tbgc'),
    "token-flow": token_flow,
    "tool-access-map": tool_access,
    "tool-activity": activity,
    "tool-calls-network": calls_network,
    "trace-waterfall": lambda d: waterfall(d, False),
    "trend-chart": trends,
    "usage-meter": usage_meter,
    "voice-session": voice,
    "writing-assistant": writing,
}


async def main():
    failures = []
    async with async_playwright() as pw:
        browser = await pw.chromium.launch(channel="chrome")
        semaphore = asyncio.Semaphore(4)
        async def check(slug, live):
            async with semaphore:
                page = await browser.new_page(viewport={"width":1440,"height":1000})
                errors = []
                def on_error(error):
                    errors.append(str(error))
                page.on("pageerror",on_error)
                source = "live" if live else "local"
                try:
                    url = "https://www.affectui.com/components/"+slug if live else LOCAL+"/previews/"+slug+".html"
                    page.set_default_timeout(12000)
                    root = page.locator("#preview .stage__look" if live else "main").first
                    for attempt in range(2):
                        try:
                            response = await page.goto(url,wait_until="domcontentloaded",timeout=30000)
                            if response and response.status >= 400:
                                raise RuntimeError(f"Preview returned HTTP {response.status}")
                            await root.scroll_into_view_if_needed()
                            break
                        except Exception:
                            if attempt or not live:
                                raise
                            await page.wait_for_timeout(700)
                    await root.locator('[class*="ui-"]' if live else '[data-part]').first.wait_for(state="attached")
                    await SCENARIOS[slug](Demo(root,live))
                    if errors and not live:
                        raise AssertionError(errors)
                    print(source,slug,"passed",flush=True)
                except Exception as exc:
                    failures.append((source,slug,str(exc)))
                    print(source,slug,str(exc)[:340],flush=True)
                finally:
                    await page.close()
        await asyncio.gather(*(check(slug,live) for slug in sys.argv[1:] or SCENARIOS for live in (True,False)))
        await browser.close()
    return bool(failures)

if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
