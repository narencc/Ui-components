"""Compare the report's three/four-action components on desktop and touch-sized Chrome."""
import argparse
import asyncio
import importlib.util
import re
from pathlib import Path
from playwright.async_api import expect

spec = importlib.util.spec_from_file_location('coverage_runner', Path(__file__).with_name('sparse-action-coverage.py'))
runner = importlib.util.module_from_spec(spec)
spec.loader.exec_module(runner)
native = runner.native


async def card(d):
    for name in ['Send for me','Open','More for Support triage','Draft only','Draft only']:
        await d.activate(d.button(name))
        active='Draft only' if name=='Draft only' else 'Send for me'
        await expect(d.button(active)).to_have_attribute('aria-pressed','true')


async def email(d):
    recipient=d.part('ui-edc__recipient')
    await d.activate(recipient)
    await d.bounds(d.root.get_by_role('listbox'))
    await d.activate(d.root.get_by_role('option').filter(has_text='Finance team'))
    for tone,name in [('Formal','Dear Finance team'),('Short','Hi Finance'),('Friendly','Hi Finance')]:
        await d.activate(d.button(tone))
        await expect(d.part('ui-edc__text')).to_contain_text(name)
    await d.activate(d.button('Remove Renewal-quote.pdf'))
    await d.activate(d.button('Attach Renewal-quote.pdf'))
    await d.activate(d.button('Edit text'))
    field=d.root.get_by_role('textbox',name='Email text')
    text='Finance team,\n'+('Please review the updated renewal terms.\n'*12)
    await field.fill(text)
    await d.bounds(field)
    await field.press('Escape')
    await expect(d.part('ui-edc__text')).to_contain_text('updated renewal terms')
    await d.activate(recipient)
    await d.activate(d.root.get_by_role('option').filter(has_text='Lena Hart'))
    await expect(d.part('ui-edc__text')).to_contain_text('Lena Hart')
    await d.activate(d.button('Discard'))
    await d.activate(d.button('Undo'))
    await expect(d.part('ui-edc__text')).to_contain_text('updated renewal terms')
    await d.activate(d.button('Send email'))
    await expect(d.root).to_contain_text('Sent to Lena Hart with Renewal-quote.pdf')
    await d.activate(d.button('Undo'))
    await d.activate(d.button('Edit text'))
    await field.press('Meta+Enter')
    await expect(d.root).to_contain_text('Sent to Lena Hart')


async def tags(d):
    fields=d.part('ui-tagc__input')
    person=fields.first
    await person.fill('invalid')
    await person.press('Enter')
    await expect(d.part('ui-tagc__message').first).to_contain_text('email address')
    await person.press('Escape')
    # Deliver a browser paste event containing rich clipboard data without changing the OS clipboard.
    await person.evaluate("""e=>{let data=new DataTransfer();data.setData('text/plain','sam@acme.com,jo@acme.com sam@acme.com');e.dispatchEvent(new ClipboardEvent('paste',{bubbles:true,cancelable:true,clipboardData:data}))}""")
    await expect(d.part('ui-tagc__count')).to_have_text('4/10')
    await d.activate(d.button('Remove jo@acme.com'))
    await person.press('ArrowLeft')
    await d.page.keyboard.press('Delete')
    await expect(d.part('ui-tagc__count')).to_have_text('2/10')
    label='Review the release and notify the team '*3
    await fields.last.fill(label.strip())
    await fields.last.press('Enter')
    await d.bounds(d.button('Remove '+label.strip()))
    await fields.last.press('Backspace')
    await fields.last.press('Backspace')
    await expect(d.button('Remove '+label.strip())).to_have_count(0)


async def rating(d):
    value=lambda label:d.root.get_by_role('radio',name=label,exact=True)
    await d.activate(value('Good response'))
    await value('Good response').press('End')
    await expect(value('Bad response')).to_be_checked()
    for number,word in [(1,'Poor'),(3,'Good'),(5,'Excellent'),(2,'Fair')]:
        await d.activate(value(f'{number} out of 5'))
        await expect(d.part('rtg-demo__word')).to_have_text(word)
    await value('2 out of 5').press('ArrowRight')
    await expect(value('3 out of 5')).to_be_checked()
    await expect(value('Bad response')).to_be_checked()
    await value('3 out of 5').press('Home')
    await expect(value('1 out of 5')).to_be_checked()


async def reactions(d):
    buttons=d.part('ui-rbc__btn')
    labels=['Like, 129 likes','Comment, 25 comments','Repost, 10 reposts','Share, 1 share']
    original=[await b.get_attribute('aria-label') for b in await buttons.all()]
    for i,label in enumerate(labels):
        await d.activate(buttons.nth(i))
        await expect(buttons.nth(i)).to_have_attribute('aria-label',label)
    for i in reversed(range(4)):
        await expect(buttons.nth(i)).to_have_attribute('aria-pressed','true')
        await d.activate(buttons.nth(i))
        await expect(buttons.nth(i)).to_have_attribute('aria-label',original[i])


async def notices(d):
    async def front(title):
        close=d.button('Dismiss '+title)
        await d.bounds(close)
        return close
    first=await front('Dark mode is here')
    await d.activate(d.button('Try it'))
    await d.activate(first)
    second=await front('Scheduled maintenance')
    await d.activate(d.root.get_by_role('link',name='View status'))
    await d.activate(second)
    third=await front('Mara invited you to Design Ops')
    await d.activate(d.button('Accept invite'))
    await d.activate(third)
    await expect(d.part('ui-nsc__close')).to_have_count(0)


async def queue(d):
    await d.click('Pause the queue')
    await d.click('One worker less')
    jobs=d.part('ui-agqc__job')
    waiting=jobs.and_(d.root.get_by_role('button',name=re.compile(r'position [2-9]'))).first
    await waiting.wait_for(timeout=10000)
    await d.activate(waiting)
    dialog=d.root.get_by_role('dialog')
    promote=dialog.get_by_role('button',name='Move to front')
    await d.bounds(promote)
    await promote.press('Enter')
    await expect(dialog).to_contain_text('High')
    await expect(promote).to_have_count(0)
    await dialog.get_by_role('button',name='Cancel',exact=True).press('Enter')
    await expect(dialog).to_have_count(0)
    await d.click('One worker more')
    await d.click('Resume the queue')
    await jobs.and_(d.root.get_by_role('button',name=re.compile('running'))).last.press('Enter',timeout=20000)
    await d.bounds(dialog)
    await dialog.get_by_role('button',name='Close details').press('Enter')
    await expect(dialog).to_have_count(0)


async def handoff(d):
    await native.agent_handoff(d)
    card=d.part('ui-ahc__card').filter(has_text='Support macro for refunds').first
    button=card.locator('button').first
    if await button.get_attribute('aria-expanded')!='true':
        await d.activate(button)
    edge=card.get_by_role('button',name='2 edge cases',exact=True)
    await edge.scroll_into_view_if_needed()
    await d.bounds(edge)
    lane=card.locator('xpath=ancestor::section[1]')
    bottom=d.part('ui-ahc__card-main').and_(lane.locator('button')).last
    await bottom.scroll_into_view_if_needed()
    await d.bounds(bottom)


async def writing(d):
    await native.writing(d)
    await d.activate(d.button('Stop dictation'))
    field=d.root.locator('textarea')
    await d.bounds(field)
    await field.fill('Review the dictated draft')
    await field.press('Enter')
    await expect(d.part('ui-wac__msg--user').last).to_contain_text('Review the dictated draft')
    await d.click('New chat')
    await d.bounds(d.part('ui-wac__chip').last)
    await d.bounds(d.root.locator('textarea'))



async def issues(d):
    await native.issues(d)
    stack=d.part('ui-aisc__stack')
    await stack.scroll_into_view_if_needed()
    box=await stack.bounding_box()
    x=box['x']+box['width']*.65
    y=box['y']+box['height']*.5
    if d.mobile:
        session=await d.page.context.new_cdp_session(d.page)
        for event,points in [('touchStart',[{'x':x,'y':y}]),('touchMove',[{'x':x-80,'y':y}]),('touchEnd',[])]:
            await session.send('Input.dispatchTouchEvent',{'type':event,'touchPoints':points})
        await session.detach()
    else:
        await d.page.mouse.move(x,y)
        await d.page.mouse.down()
        await d.page.mouse.move(x-80,y,steps=5)
        await d.page.mouse.up()
    await expect(d.part('ui-aisc__count')).to_have_text('2 / 6')
    await d.bounds(d.button('Previous issue'))


async def composer(d):
    await native.chat_composer(d)
    await d.click('Connect apps')
    menu=d.part('ui-ccc__menu').last
    option=menu.locator('[aria-checked]').first
    old=await option.get_attribute('aria-checked')
    await d.activate(option)
    if not await menu.is_visible():
        await d.click('Connect apps')
    await expect(option).to_have_attribute('aria-checked','false' if old=='true' else 'true')
    await d.bounds(option)
    await d.page.keyboard.press('Escape')
    await d.click('Voice input')
    await d.click('Discard recording')
    await expect(d.root.get_by_role('textbox')).to_have_value('')


async def chart(d):
    await native.trends(d)
    await d.activate(d.root.get_by_role('radio',name='Area',exact=True))
    plot=d.part('ui-trc__plot').first
    await plot.focus()
    await plot.press('ArrowRight')
    await d.bounds(d.part('ui-trc__tooltip').first)
    await d.activate(d.root.get_by_role('radio',name='Line',exact=True))


async def meter(d):
    await native.usage_meter(d)
    bar=d.part('ui-umc__bar')
    await bar.focus()
    await bar.press('ArrowRight')
    await bar.press('ArrowRight')
    await d.bounds(bar)
    await d.bounds(d.part('ui-umc__action-text'))


async def repo(d):
    await native.repo(d)
    tile=d.part('ui-rpmc__tile').nth(5)
    await d.activate(tile)
    await expect(d.part('ui-rpmc__tip-path')).to_contain_text('LoginForm.tsx')
    await d.bounds(d.part('ui-rpmc__tip-path'))
    await tile.press('Escape')


async def toast(d):
    await native.toast(d)
    await d.click('Save draft')
    item=d.part('ui-tsc__title').filter(has_text='Draft saved').first
    await d.bounds(item)
    await d.button('Save draft').press('F8')
    focused=d.root.locator('[data-toast-id]:focus')
    await expect(focused).to_have_count(1)
    identity=await focused.get_attribute('data-toast-id')
    await focused.press('Escape')
    await expect(d.root.locator('[data-toast-id="'+identity+'"]')).to_have_count(0)


SCENARIOS={k:native.SCENARIOS[k] for k in ['agent-fleet','agent-issue-stack','agent-metro-map','autonomy-dial',
    'breakdown-chart','chat-composer','decision-table','handoff-swimlanes','integration-settings','project-card',
    'repo-map','toaster','token-flow','trend-chart','usage-meter']}
SCENARIOS.update({'card':card,'email-draft':email,'tag-input':tags,'notification-stack':notices,'rating':rating,
    'reaction-bar':reactions,'repo-map':repo,'toaster':toast,'agent-issue-stack':issues,'chat-composer':composer,'trend-chart':chart,'usage-meter':meter,'agent-queue':queue,'agent-handoff':handoff,'writing-assistant':writing})


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('slugs',nargs='*')
    parser.add_argument('--widths',nargs='+',type=int,default=[390,1440])
    parser.add_argument('--source',choices=['live','gallery','both'],default='both')
    parser.add_argument('--jobs',type=int,default=4)
    raise SystemExit(asyncio.run(runner.run(parser.parse_args(),SCENARIOS)))
