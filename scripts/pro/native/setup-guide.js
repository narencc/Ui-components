function installNative(api) {
  const {one, all, selector} = componentParts(api, 'ui-sgdc');
  let marks;
  function progress() {
    const tasks = all('task'), done = tasks.filter(t => t.dataset.state === 'done').length;
    const ratio = done/tasks.length;
    one('count').textContent = done+'/'+tasks.length;
    one('track').setAttribute('aria-valuenow', Math.round(ratio*100));
    one('fill').style.transform = 'scaleX('+ratio+')';
  }
  function toggleTask(button) {
    const group = button.closest(selector('group')), tasks = all('task',group);
    const done = tasks.filter(t => t.dataset.state === 'done').length + (button.dataset.state === 'done' ? -1 : 1);
    tasks.forEach((task,i) => {
      const state = i < done ? 'done' : i === done ? 'current' : 'locked';
      api.setAttributes(task, {'data-state':state,'aria-pressed':String(i < done),disabled:state === 'locked' ? '' : null});
      one('mark',task).replaceChildren(...marks[state].map(n => n.cloneNode(true)));
    });
    api.setAttributes(one('group-title',group), {'data-done':done === tasks.length ? 'true' : null});
    progress();
  }
  return {
    mounted() { marks={}; for (const t of all('task')) marks[t.dataset.state]=[...one('mark',t).childNodes]; },
    click(e) {
      const b=e.target.closest('button');
      if (!b) return;
      if (b.matches(selector('task'))) toggleTask(b);
      if (b.matches(selector('group-head'))) {
        for (const group of all('group')) {
          const head=one('group-head',group), open=head===b && head.getAttribute('aria-expanded')==='false';
          api.setAttributes(group, {'data-open':open?'true':null});
          api.setAttributes(head, {'aria-expanded':String(open)});
          api.setAttributes(one('panel',group), {inert:open?null:''});
          one('panel',group).style.gridTemplateRows=open?'1fr':'0fr';
        }
      }
      if (b.matches(selector('icon-btn'))) {
        if (!b.hasAttribute('aria-expanded')) { api.reset(); return true; }
        const open=b.getAttribute('aria-expanded')==='false';
        api.setAttributes(b, {'aria-expanded':String(open),'aria-label':(open?'Minimize':'Expand')+' setup guide'});
        api.setAttributes(one('body'), {'data-hidden':open?null:'true',inert:open?null:''});
        one('body').style.gridTemplateRows=open?'1fr':'0fr';
      }
      return true;
    }
  };
}
