  const popup = previewPopups(stage,theme), {part} = popup;
  const more = part('ui-bcrc__more'), item = part('ui-bcrc__item'), link = part('ui-bcrc__link');
  function reveal(button, focus) {
    if (popup.anchor === button) { popup.close(); return; }
    const menu = popup.sample('active0',part('ui-bcrc__menu'));
    const samples = [...menu.children];
    menu.replaceChildren(...button.title.split(' / ').map(label => {
      const row = (samples.find(el=>el.title===label) || samples[0]).cloneNode(true);
      row.title=label; row.querySelector(part('ui-bcrc__menu-label')).textContent=label; return row;
    }));
    button.setAttribute('aria-controls',menu.id);
    popup.open(menu,button,{gap:6});
    if (focus) menu.firstElementChild.focus();
  }
  const folders = {
    "Acme": [["Agents", "3 agents"], ["Knowledge base", "2 files"]],
    "Acme/Agents": [["Research bot", "Weekdays at 9:00"], ["Support triage", "On new tickets"], ["Release notes writer", "On every merge"]],
    "Acme/Agents/Research bot": [["Runs", "3 runs"], ["Sources", "1 file"]],
    "Acme/Agents/Research bot/Runs": [["Run #4821 · Summarise Q3 support tickets and draft a fix plan for the export timeout", "Finished 4 min ago · 23 tool calls"], ["Run #4820 · Weekly competitor digest", "Finished yesterday · 41 tool calls"], ["Run #4819 · Pricing page review", "Failed on Monday · 7 tool calls"]],
    "Acme/Agents/Research bot/Sources": [["support-handbook.md", "Edited 2 days ago"]],
    "Acme/Agents/Support triage": [["Runs", "1 run"]],
    "Acme/Agents/Support triage/Runs": [["Run #912 · Tag 48 new tickets", "Finished 1 h ago · 48 tool calls"]],
    "Acme/Agents/Release notes writer": [["Runs", "1 run"]],
    "Acme/Agents/Release notes writer/Runs": [["Run #77 · Notes for v2.14", "Finished on Friday · 12 tool calls"]],
    "Acme/Knowledge base": [["support-handbook.md", "Edited 2 days ago"], ["pricing-2026.pdf", "Added last week"]]
  };
  const initial = ['Acme','Agents','Research bot','Runs',folders['Acme/Agents/Research bot/Runs'][0][0]];
  let path = initial.slice();
  const demo = name => part('bcr-democ__'+name);
  function render(next) {
    popup.close();
    path = next;
    const list = stage.querySelector(part('ui-bcrc__list')), body = stage.querySelector(demo('body'));
    const crumb = (view,sel) => popup.sample(view,sel);
    const separator = crumb('base',part('ui-bcrc__sep'));
    const leaf = !folders[path.join('/')];
    const fold = path.length>4 ? (compact.matches ? path.length-2 : path.length-3) : 0;
    list.replaceChildren();
    path.forEach((name,index)=>{
      if (index>0 && index<fold+1 && index!==1) return;
      if (index) list.append(separator.cloneNode(true));
      if (fold && index===1) {
        const wrapper=crumb('base',item+':has('+more+')');
        const button=wrapper.querySelector(more);
        button.title=path.slice(1,fold+1).join(' / ');
        button.ariaLabel='Show '+fold+' more crumb'+(fold===1?'':'s');
        list.append(wrapper); return;
      }
      const current=index===path.length-1;
      const sample=current?crumb(index?'base':'active1','[aria-current=page]'):
        crumb('active2',index?'li:nth-of-type(3) button':link);
      const li=crumb('base',item); li.toggleAttribute('data-current',current);
      const element=sample;
      element.querySelector(part('ui-bcrc__label')).textContent=name;
      element.title=name;
      li.replaceChildren(element);list.append(li);
    });
    const contents=crumb(leaf?'base':'active1',demo(leaf?'leaf':'rows'));
    if (leaf) {
      const [name,meta]=folders[path.slice(0,-1).join('/')].find(([name])=>name===path.at(-1));
      contents.querySelector(demo('name')).textContent=name;
      contents.querySelector(demo('meta')).textContent=meta;
    } else {
      const sample=contents.firstElementChild;contents.replaceChildren();
      for (const [name,meta] of folders[path.join('/')]) {
        const row=sample.cloneNode(true);
        row.querySelector(demo('name')).textContent=name;row.querySelector(demo('name')).title=name;
        row.querySelector(demo('meta')).textContent=meta;
        contents.append(row);
      }
    }
    body.replaceChildren(contents);
  }
  function ascend(name) {
    // Resizing the fixture can restore its initial trail before the next click.
    if (!path.includes(name) || stage.querySelector('[aria-current=page]').textContent!==path.at(-1)) path=initial.slice();
    const at=path.indexOf(name);
    if(at>=0)render(path.slice(0,at+1));
  }
  stage.addEventListener('click',event=>{
    const button=event.target.closest(more), menuItem=event.target.closest('[role=menuitem]');
    const crumb=event.target.closest(link), row=event.target.closest(demo('row'));
    if(button)reveal(button,false);
    else if(menuItem)ascend(menuItem.title);
    else if(crumb)ascend(crumb.textContent.trim());
    else if(row)render([...path,row.querySelector(demo('name')).textContent]);
  });
  stage.addEventListener('keydown',event=>{
    if(event.key==='ArrowDown' && event.target.matches(more)) {event.preventDefault();reveal(event.target,true);}
    else if(popup.panel && ['ArrowDown','ArrowUp','Home','End'].includes(event.key)) {
      event.preventDefault();const rows=[...popup.panel.children],i=rows.indexOf(event.target);
      rows[event.key==='Home'?0:event.key==='End'?rows.length-1:(i+(event.key==='ArrowDown'?1:-1)+rows.length)%rows.length].focus();
    }
  });
