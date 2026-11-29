"""Exercise expanded gallery states in Playwright. Add --live for the public reference."""
import argparse
import asyncio
import importlib.util
import re
from pathlib import Path

from playwright.async_api import async_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("workflows", Path(__file__).with_name("compare-native.py"))
workflows = importlib.util.module_from_spec(spec)
spec.loader.exec_module(workflows)


async def within(element, container=None):
    await expect(element).to_be_visible()
    edges = await element.evaluate("""(e, parent) => {
        const r = e.getBoundingClientRect();
        const box = parent ? parent.getBoundingClientRect() : {left:0, right:innerWidth};
        return [r.left-box.left, box.right-r.right, r.width, r.height];
    }""", await container.element_handle() if container else None)
    assert min(edges[:2]) >= -1 and min(edges[2:]) > 0, (element, edges)


async def breadcrumb(d):
    button = d.part("ui-bcrc__more")
    await button.click()
    menu = d.part("ui-bcrc__menu")
    await within(menu)
    items = d.part("ui-bcrc__menu-item")
    assert await items.count() >= 2
    await items.last.click()
    await expect(menu).to_have_count(0)
    await d.root.get_by_role("button", name="Acme", exact=True).click()
    for name in ["Agents", "Research bot", "Runs", "Run #4820 · Weekly competitor digest"]:
        row = d.part("bcr-democ__row").filter(has_text=name)
        await row.click()
        await expect(d.root.locator('[aria-current="page"]')).to_have_text(name)
    await expect(d.part("bcr-democ__leaf")).to_contain_text("41 tool calls")


async def color(d):
    trigger, panel = d.part("ui-clpc__trigger"), d.part("ui-clpc__pop")
    if await panel.is_visible():
        await panel.locator('button').first.focus()
        await d.root.page.keyboard.press('Escape')
    await trigger.click()
    await within(panel)
    presets, field = d.part("ui-clpc__preset"), d.part("ui-clpc__input")
    await presets.nth(2).click()
    first = await field.input_value()
    await presets.nth(4).click()
    second = await field.input_value()
    assert first != second
    await d.root.page.keyboard.press("Escape")
    await trigger.click()
    await within(panel)
    await expect(field).to_have_value(second)


async def options(d, time):
    trigger = d.part("ui-tpkc__toggle" if time else "ui-selc__trigger")
    panel = d.root.get_by_role("listbox")
    for index in range(2 if time else 3):
        await trigger.nth(index).click()
        await within(panel)
        anchor = d.part("ui-tpkc__box").nth(index) if time else trigger.nth(index)
        # Wait for the reference's scale-in animation before measuring the final edges.
        await panel.evaluate("e => Promise.all(e.getAnimations().filter(a => a.effect.getTiming().iterations !== Infinity).map(a => a.finished.catch(()=>{})))")
        a, b = await anchor.bounding_box(), await panel.bounding_box()
        assert abs(a["x"] - b["x"]) < 6 and abs(a["width"] - b["width"]) < 6, (a, b)
        options = panel.get_by_role("option")
        assert await options.count() > 2
        choice = options.nth(2)
        label = (await choice.inner_text()).splitlines()[0]
        await choice.click()
        await expect(panel).to_have_count(0)
        await trigger.nth(index).click()
        await expect(panel.get_by_role("option",selected=True)).to_contain_text(label)
        await d.root.page.keyboard.press("Escape")


async def dialog(d):
    page = d.root.page
    await d.part("ui-dlgc__close").click()
    second = d.part("dlg-demo__row").nth(1)
    await second.get_by_role("button",name="Edit").click()
    # The live dialog can be portaled outside of its preview container.
    modal = page.locator("dialog[open]:visible").last if d.live else d.root.locator("dialog[open]")
    await within(modal)
    await expect(modal.locator("input")).to_have_value("Inbox triage")
    await modal.locator("input").fill("Triage test")
    await modal.get_by_role("button",name="Save").click()
    await second.get_by_role("button",name=re.compile("Delete ")).click()
    await within(modal)
    await expect(modal).to_contain_text("Delete Triage test?")
    await modal.get_by_role("button",name="Keep it").click()
    await expect(second).to_contain_text("Triage test")


async def smart(d):
    await d.click("Alternatives")
    option = d.part("ui-src__option").first
    await within(option)
    await option.click()
    await d.click("Accept")
    await d.click("Undo")
    await d.click("Alternatives")
    await within(d.part("ui-src__option").last)


async def billing(d):
    await workflows.billing(d)
    trigger = d.part("ui-bsc__inline").last
    await trigger.click()
    menu = d.part("ui-bsc__menu")
    await within(menu)
    last = menu.get_by_role("option").last
    if d.live:
        # The reference clips the last inline option. Use its keyboard action there.
        await last.press("Enter")
    else:
        await last.click()
    await trigger.click()
    await within(menu.get_by_role("option").last)


async def research(d):
    sources = d.part("ui-rshc__src")
    for index in (0, 1):
        await sources.nth(index).focus()
        await sources.nth(index).press('Enter')
        quote, pop = d.part("ui-rshc__quote"), d.part("ui-rshc__pop")
        await within(pop)
        await within(quote, pop)
        extent = await quote.evaluate("""e => {
            const r = document.createRange(); r.selectNodeContents(e);
            return [r.getBoundingClientRect().bottom, e.getBoundingClientRect().bottom];
        }""")
        assert extent[0] <= extent[1] + 2, extent
        await sources.nth(index).press('Escape')


async def action_menu(d, context):
    prefix = "ui-ctxc__" if context else "ui-dmc__"
    trigger = d.part("ctx-demo__row" if context else "dm-demo__more")
    if await d.part(prefix+"panel").first.is_visible():
        await d.part(prefix+"item").first.focus()
        await d.root.page.keyboard.press("Escape")
    for index in (1, 2):
        await trigger.nth(index).click(button="right" if context else "left")
        parent = d.part(prefix+"panel").first
        await within(parent)
        item = parent.get_by_text("Move to",exact=True)
        await item.hover()
        child = d.root.get_by_text("Archive",exact=True).last
        await within(child)
        await child.click()
    if not context:
        await d.part("dm-demo__sort").click()
        await d.root.get_by_text("Name",exact=True).last.click()
        await expect(d.part("dm-demo__sort")).to_contain_text("Name")


async def calendar(d):
    for field in (0,1):
        trigger = d.part("ui-dpkc__trigger").nth(field)
        await trigger.click()
        panel = d.part("ui-dpkc__panel")
        await within(panel)
        before = await d.part("ui-dpkc__title").inner_text()
        await panel.get_by_role("button",name="Next month").click()
        await expect(d.part("ui-dpkc__title")).not_to_have_text(before)
        await within(panel)
        await panel.get_by_role("button",name="Previous month").click()
        await expect(d.part("ui-dpkc__title")).to_have_text(before)
        await panel.get_by_role("button",name="Next month").click()
        await panel.locator("button[data-day]:not([data-outside]):not([aria-disabled=true])").first.click()
        await expect(panel).to_have_count(0)
        await trigger.click()
        await within(panel)
        await expect(panel.locator("[data-chosen]")).to_have_count(1)
        await panel.get_by_role("button",name="Next month").press("Escape")


async def schedule(d):
    schedule_button = d.root.locator("button[aria-haspopup=dialog]").first
    if await d.root.get_by_text("Save",exact=True).is_visible():
        await d.root.get_by_text("Cancel",exact=True).click()
    await d.part("pop-demo__info").click()
    await within(d.part("pop-demo__tip"))
    await d.part("pop-demo__info").press("Escape")
    await schedule_button.click()
    daily = d.root.locator('input[value=daily]')
    await daily.locator('..').click()
    await d.root.get_by_text("Save",exact=True).click()
    await expect(schedule_button).to_contain_text("Every day")
    await schedule_button.click()
    await expect(daily).to_be_checked()
    await within(d.root.get_by_text("Save",exact=True))


async def toolbar(d):
    for index in (1,2,3):
        button = d.part("ui-icbc").nth(index)
        await button.hover()
        tip = d.root.get_by_role("tooltip")
        await expect(tip).to_contain_text(await button.get_attribute("aria-label"))
        await within(tip)


async def finder(d):
    icons = d.part("ui-afdc__icon")
    for i in (0,1,2):
        await icons.nth(i).click()
        await within(icons.nth(i),d.part("ui-afdc__content"))
    await icons.nth(2).dblclick()
    await d.root.get_by_role("button",name="Back",exact=True).click()
    await within(icons.nth(2),d.part("ui-afdc__content"))


async def filters(d):
    group = d.part("ui-fmc__group-head").filter(has_text="Region")
    await group.click()
    await d.part("ui-fmc__option").filter(has_text="DACH").click()
    await within(group,d.part("ui-fmc"))
    await group.click()
    await within(group,d.part("ui-fmc"))


async def tool_access(d):
    await workflows.tool_access(d)
    await d.root.get_by_role("tab",name="Coder").click()
    await d.click("GitHub, used")
    await d.root.get_by_role("button",name="Replay",exact=True).press("Enter")
    edit = d.root.get_by_role("button",name="Edit input")
    frame = d.part("ui-tamc__panel")
    assert await edit.evaluate("(e,p)=>e.getBoundingClientRect().bottom <= p.getBoundingClientRect().bottom + 1",await frame.element_handle())


async def crew(d):
    cards = d.root.locator(".ui-acrc__node" if d.live else ".card")
    panel = d.root.locator(".ui-acrc__panel" if d.live else "dialog[open]")
    await cards.first.click()
    await within(panel)
    await panel.get_by_role("button",name="Pause",exact=True).click()
    await expect(cards.first).to_have_attribute("aria-label",re.compile("Paused"))
    await panel.get_by_role("button",name="Resume",exact=True).click()
    await d.root.page.keyboard.press("Escape")
    for project,count in [("Write the launch post",5),("Migrate to Postgres 17",6)]:
        project = d.root.locator("button[aria-haspopup=listbox]")
        await within(project)
        await project.click()
        option=d.root.get_by_role("option",name=project)
        await within(option)
        await option.click()
        await expect(cards).to_have_count(count)


async def stepper(d):
    fields = d.root.locator("input")
    await fields.first.fill("Test workspace")
    await d.click("Continue")
    await within(d.root.get_by_role("button",name="Back"))
    await d.click("Back")
    await expect(fields.first).to_have_value("Test workspace")
    await d.click("Continue")
    await d.click("Continue")
    await within(d.root.get_by_role("button",name="Back"))


async def resize(d):
    for handle in await d.root.get_by_role("separator").all():
        before = await handle.get_attribute("aria-valuenow")
        key = "ArrowDown" if await handle.get_attribute("aria-orientation") == "horizontal" else "ArrowRight"
        await handle.press(key)
        await expect(handle).not_to_have_attribute("aria-valuenow",before)
        await within(handle)
        await handle.press("ArrowUp" if key=="ArrowDown" else "ArrowLeft")
        await within(handle)


async def hover_card(d):
    for index in [2,3,0]:
        link = d.part("hvc-demo__link").nth(index)
        await link.focus()
        await link.hover()
        card = d.part("ui-hvcc")
        await within(card)
        await link.press("Escape")
        await expect(card).to_be_hidden()


CASES = {
    "agent-crew": crew, "stepper-form": stepper, "resizable": resize, "hover-card": hover_card,
    "date-picker": calendar, "popover": schedule, "tooltip": toolbar,
    "agent-finder": finder, "filter-menu": filters, "breadcrumb": breadcrumb, "color-picker": color, "time-picker": lambda d: options(d,True),
    "select": lambda d: options(d,False), "dialog": dialog, "smart-recommendation": smart,
    "billing-schedule": billing, "deep-research-progress": research,
    "context-menu": lambda d: action_menu(d,True), "dropdown-menu": lambda d: action_menu(d,False),
    "tool-access-map": tool_access, "agent-graph": workflows.agent_graph,
    "cost-waterfall": lambda d: workflows.waterfall(d,True),
}


async def run(args):
    failed = []
    async with async_playwright() as pw:
        browser = await (pw.chromium.launch(channel="chrome") if args.browser == "chrome" else pw.webkit.launch())
        jobs = asyncio.Semaphore(3)
        async def check(slug, width):
            async with jobs:
                page = await browser.new_page(viewport={"width":width, "height":960}, has_touch=width<500)
                page.set_default_timeout(9000)
                try:
                    if args.live:
                        await page.goto("https://www.affectui.com/components/"+slug,wait_until="domcontentloaded",timeout=30000)
                        root = page.locator("#preview .stage__look").first
                        decline = page.get_by_role("button",name="Decline",exact=True)
                        if await decline.is_visible():
                            await decline.click()
                    else:
                        await page.goto((ROOT/"index.html").as_uri()+"#"+slug)
                        root = page.frame_locator("#preview").locator("main")
                    await root.locator(":scope > *").first.wait_for(state="attached")
                    await root.evaluate("e=>e.scrollIntoView({block:'center',behavior:'instant'})")
                    await CASES[slug](workflows.Demo(root,args.live))
                    print("PASS",width,slug,flush=True)
                except Exception as error:
                    failed.append((width,slug,str(error)))
                    print("FAIL",width,slug,str(error)[:300],flush=True)
                finally:
                    await page.close()
        await asyncio.gather(*(check(s,w) for s in (args.slugs or CASES) for w in [390,1440]))
        await browser.close()
    if failed:
        for width,slug,error in failed: print(width,slug,error[:700])
        raise SystemExit(1)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--browser",choices=["chrome","webkit"],default="chrome")
    parser.add_argument("--live",action="store_true")
    parser.add_argument("slugs",nargs="*")
    asyncio.run(run(parser.parse_args()))
