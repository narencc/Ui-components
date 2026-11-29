  const popup = previewPopups(stage,theme);
  const part = name => popup.part('ui-dpkc__' + name);
  const format = (date, options) => date.toLocaleDateString('en-GB', options);
  const parse = text => new Date(text.replace(/^\w+, /, ''));
  const short = date => format(date,{weekday:'short', day:'numeric', month:'short', year:'numeric'});
  const long = date => format(date,{weekday:'long', day:'numeric', month:'long', year:'numeric'});
  let month, focused, earliest, selected, today, weekdaysOnly, original, arrows;
  function draw() {
    const panel = popup.panel;
    const groups = panel.querySelector(part('weeks'));
    const sampleWeek = original.querySelector(part('week'));
    const samples = [...original.querySelectorAll(part('day'))];
    const normal = samples.find(day => !day.hasAttribute('aria-disabled') && !day.hasAttribute('data-chosen'));
    const chosen = samples.find(day => day.hasAttribute('data-chosen'));
    const disabled = samples.find(day => day.hasAttribute('aria-disabled') && !day.hasAttribute('aria-current'));
    const start = new Date(month);
    start.setDate(1 - (month.getDay() + 6) % 7);
    groups.replaceChildren();
    const cursor = new Date(start);
    for (let weekIndex = 0; weekIndex < 6; weekIndex++) {
      const week = sampleWeek.cloneNode(false);
      for (let i = 0; i < 7; i++, cursor.setDate(cursor.getDate() + 1)) {
        const off = cursor < earliest || (weekdaysOnly && [0,6].includes(cursor.getDay()));
        const isChosen = Number(cursor) === Number(selected);
        const cell = (off ? disabled : isChosen && chosen ? chosen : normal).parentElement.cloneNode(true);
        const day = cell.querySelector('button');
        day.textContent = cursor.getDate();
        day.dataset.day = Number(cursor);
        day.setAttribute('aria-label', long(cursor));
        for (const [attr, flag] of [['data-chosen',isChosen],['data-outside',cursor.getMonth() !== month.getMonth()],['aria-disabled',off]]) {
          if (flag) day.setAttribute(attr,'true'); else day.removeAttribute(attr);
        }
        if (+cursor === +today) day.setAttribute('aria-current','date'); else day.removeAttribute('aria-current');
        day.tabIndex = +cursor === +focused ? 0 : -1;
        cell.setAttribute('aria-selected',String(isChosen));
        week.append(cell);
      }
      groups.append(week);
    }
    panel.querySelector(part('title')+' span').textContent = format(month,{month:'long',year:'numeric'});
    arrows[0].disabled = new Date(month.getFullYear(),month.getMonth(),0) < earliest;
    arrows.forEach((button,i)=>button.className=original.querySelectorAll(part('arrow'))[button.disabled ? 0 : 1].className);
  }
  function shiftMonth(date, count) {
    const next = new Date(date.getFullYear(), date.getMonth() + count + 1, 0);
    next.setDate(Math.min(date.getDate(), next.getDate()));
    return next;
  }
  function showDay(date, moveFocus) {
    focused = date < earliest ? earliest : date;
    month = new Date(focused.getFullYear(), focused.getMonth(), 1);
    draw();
    if (moveFocus) popup.panel.querySelector('[data-day][tabindex="0"]').focus({preventScroll:true});
  }
  function openCalendar(trigger) {
    const triggers = [...stage.querySelectorAll(part('trigger'))];
    const index = triggers.indexOf(trigger);
    original = popup.sample('active'+index,part('panel'));
    const panel = original.cloneNode(true);
    today = parse(original.querySelector('[aria-current=date]').getAttribute('aria-label'));
    earliest = index ? parse(triggers[0].querySelector(part('value')).textContent) : today;
    weekdaysOnly = index === 0;
    selected = parse(trigger.querySelector(part('value')).textContent);
    const initial = isNaN(selected) ? earliest : selected;
    panel.style.width = '240px';
    popup.open(panel,trigger,{gap:6});
    trigger.setAttribute('aria-controls',panel.id);
    arrows = [...panel.querySelectorAll(part('arrow'))];
    showDay(initial, true);
  }
  stage.addEventListener('click', event => {
    const trigger=event.target.closest(part('trigger')), day=event.target.closest(part('day')), arrow=event.target.closest(part('arrow'));
    if (trigger) {
      if (popup.anchor === trigger) popup.close(); else openCalendar(trigger);
    } else if (arrow) {
      showDay(shiftMonth(focused, arrow === arrows[0] ? -1 : 1), false);
    } else if (day && day.getAttribute('aria-disabled') !== 'true') {
      popup.anchor.querySelector(part('value')).textContent = short(new Date(Number(day.dataset.day)));
      popup.close(undefined,true);
    }
  });
  stage.addEventListener('keydown',event=>{
    if (['ArrowDown','ArrowUp'].includes(event.key) && event.target.matches(part('trigger'))) {
      event.preventDefault();
      if (popup.anchor !== event.target) openCalendar(event.target);
      else popup.panel.querySelector('[data-day][tabindex="0"]').focus();
      return;
    }
    if (!event.target.matches(part('day'))) return;
    let target = new Date(Number(event.target.dataset.day));
    const weekday = (target.getDay() + 6) % 7;
    const right = getComputedStyle(event.target).direction === 'rtl' ? -1 : 1;
    const days = {ArrowLeft:-right, ArrowRight:right, ArrowUp:-7, ArrowDown:7, Home:-weekday, End:6-weekday};
    if (event.key in days) target.setDate(target.getDate() + days[event.key]);
    else if (event.key === 'PageUp' || event.key === 'PageDown') {
      target = shiftMonth(target, (event.shiftKey ? 12 : 1) * (event.key === 'PageUp' ? -1 : 1));
    } else return;
    event.preventDefault();
    showDay(target, true);
  });
