// Both waterfalls use a tree of spans. Expanding a span and inspecting it are independent.
function installNative(api) {
  const cost = api.model.slug === 'cost-waterfall';
  const prefix = cost ? 'ui-cwfc' : 'ui-trwc';
  const {one, all, selector, enter} = componentParts(api, prefix);
  const spans = api.model.native.data, templates = api.model.native.templates;
  const total = Math.max(...spans.map(span => span.until));
  const nodes = new Map(), folded = new Set();
  // Each trace axis leaves room for the live duration and advances to the next labeled range.
  const traceAxes = [[10000,2000],[15000,3000],[20000,5000],[30000,10000],
    [45000,10000],[60000,15000],[90000,20000],[120000,30000]];
  const compact = n => n >= 100000 ? Math.round(n / 1000) + 'k' : n >= 1000 ? (n / 1000).toFixed(1) + 'k' : String(Math.round(n));
  const dollars = n => n ? '$' + n.toFixed(2) : '$0';
  const millis = n => n >= 60000 ? Math.floor(n / 60000) + 'm ' + Math.round(n % 60000 / 1000) + 's' : n >= 10000 ? Math.round(n / 1000) + 's' : n >= 1000 ? (n / 1000).toFixed(1) + 's' : Math.floor(n) + 'ms';
  const number = s => (parseFloat(s) || 0) * (s?.endsWith('k') ? 1000 : 1);
  let timer, began, mode, selected, chartScale, highlighted;
  const disclosure = i => spans.some(s => s.parent === i);
  function visible(i, now) {
    if (spans[i].at > now) return false;
    for (let parent = spans[i].parent; parent != null; parent = spans[parent].parent) if (folded.has(parent)) return false;
    return true;
  }
  function sectionText(text) {
    return [...text.matchAll(/(?:^|\n)(PROMPT|RESPONSE|TASK|RESULT|INPUT|OUTPUT)\n+([\s\S]*?)(?=\n+(?:PROMPT|RESPONSE|TASK|RESULT|INPUT|OUTPUT)\n|$)/g)];
  }
  function detail(i) {
    const row = nodes.get(i)?.row;
    if (!row) return;
    const span = spans[i];
    const box = api.insert(templates.detail, cost ? row.parentElement : one('body'));
    box.ariaLabel = span.name + ' details';
    const sections = sectionText(span.detail);
    if (cost) {
      const io = one('io', box);
      sections.forEach(([,label,body],j) => {
        const el = io.children[j] || io.appendChild(io.firstElementChild.cloneNode(true));
        el.firstElementChild.textContent = label;
        el.lastElementChild.textContent = body.trim();
      });
    } else {
      const lines = span.detail.split('\n');
      one('pop-name', box).textContent = span.name;
      one('pop-kind', box).textContent = span.kind + ' · ' + span.model;
      one('pill', box).textContent = row.dataset.status;
      api.setAttributes(box, {'data-kind':row.dataset.kind,'data-status':row.dataset.status});
      const metrics = one('pop-stats', box), template = metrics.firstElementChild.cloneNode(true);
      metrics.replaceChildren();
      for (let j = 3; j < lines.length && /^(DURATION|STARTED|COST|TOKENS IN|TOKENS OUT|SPANS)$/.test(lines[j]); j += 2) {
        const pair = template.cloneNode(true);
        pair.firstElementChild.textContent = lines[j]; pair.lastElementChild.textContent = lines[j+1]; metrics.append(pair);
      }
      one('pop-io', box)?.remove();
      sections.forEach(([,label,body]) => {
        const io = api.insert(templates.io, box);
        io.firstElementChild.textContent = label; io.lastElementChild.textContent = body.trim();
      });
      if (span.status === 'failed') api.insert(templates.error,box);
      const bounds = row.getBoundingClientRect();
      const parent=one('body').getBoundingClientRect(),width=Math.min(320,parent.width-16);
      Object.assign(box.style,{position:'absolute',zIndex:'5',width:width+'px',height:'max-content',maxHeight:'none',inset:'auto',display:'grid'});
      const center=bounds.left-parent.left+bounds.width*.55;
      box.style.left=Math.max(8,Math.min(parent.width-width-8,center-width/2))+'px';
      box.style.top=(bounds.bottom-parent.top+6)+'px';
    }
    enter(box);
  }
  function inspect(i) {
    one(cost ? 'detail' : 'pop')?.remove();
    selected = selected === i ? null : i;
    for (const [id,{row}] of nodes) api.setAttributes(row,{'aria-selected':String(id === selected)});
    if (selected != null) detail(selected);
  }
  function scale(range, values, ticks, format) {
    if (chartScale === mode + range) return;
    chartScale = mode + range;
    const layer = one('layer');
    all('tick',layer).forEach(e => e.remove());
    ticks.forEach(n => {
      const el = api.insert(templates.tick,layer);
      el.firstElementChild.textContent = format(n);
      el.style.setProperty('--v',n);
      el.style.left = (n / range * 100) + '%';
    });
    values.style.setProperty('--'+prefix+'-range',range);
  }
  function draw() {
    const clock = (performance.now()-began) * (cost ? 1 : 6);
    const now = Math.min(clock,total);
    const root = api.stage.querySelector('[data-part="'+prefix+'"]'), list = one('rows');
    const stats = all('stat'), fracs = spans.map(s => Math.max(0, Math.min(1,(now-s.at)/Math.max(1,s.until-s.at))));
    let spent=0, input=0, output=0, best=-1, maxCost=0, tokensOffset=0;
    const tokensBase = [];
    spans.forEach((s,i) => {
      if (!cost) return;
      const progress = fracs[i], parent = s.parent;
      if (parent == null) {
        tokensBase[i] = tokensOffset; tokensOffset += number(s.columns.tok);
        spent += progress*s.cost; input += progress*number(s.columns.in); output += progress*number(s.columns.out);
      } else {
        const previous = spans.slice(parent+1,i).reduce((n,el) => n+(el.parent===parent ? number(el.columns.tok):0),0);
        tokensBase[i] = tokensBase[parent]+previous;
      }
      if (progress*s.cost>maxCost) {best=i; maxCost=progress*s.cost;}
    });
    let range, step;
    if (cost) {
      range = mode==='cost' ? Math.max(.1,Math.ceil(spent*10)/10) : Math.max(10000,Math.ceil((input+output)/25000)*25000);
      step = mode==='cost' ? (range>.3 ? .2 : .05) : (range>50000 ? 50000 : 10000);
    } else {
      const needed=now*1.2;
      [range,step] = traceAxes.find(([limit]) => needed<=limit) || [Math.ceil(needed/30000)*30000,30000];
    }
    const ticks=[];
    for(let n=0;cost ? n<=range+1e-8 : n<range;n+=step)ticks.push(n);
    scale(range,root,ticks,cost ? mode==='cost' ? dollars : compact : n => n===0?'0s':millis(n).replace(/ 0s$/,''));
    root.style.setProperty('--'+prefix+'-at',now);
    const empty=one('empty');if(empty)empty.hidden=now>=spans[0].at;
    list.hidden=now<spans[0].at;
    if(!list.hidden)list.style.display='block';
    spans.forEach((s,i) => {
      let entry=nodes.get(i);
      if(!visible(i,now)){
        if(entry){entry.wrap.remove();nodes.delete(i);}
        return;
      }
      if(!entry){
        const wrap=api.insert(templates[i],list),row=cost?one('row',wrap):wrap;
        const next=[...nodes.entries()].filter(([id])=>id>i).sort((a,b)=>a[0]-b[0])[0];
        if(next)list.insertBefore(wrap,next[1].wrap);
        api.setAttributes(row,{'aria-hidden':null,'data-leaving':null,'data-open':null});
        row.dataset.spanIndex=i;entry={wrap,row};nodes.set(i,entry);enter(wrap);
        row.style.cursor='pointer';
      }
      const {row}=entry, progress=fracs[i], status=progress<1?'running':s.status;
      const attrs={'aria-selected':String(i===selected),'data-status':status,'aria-label':progress===1?s.label:s.name+', '+s.kind+', Running','tabindex':i===(highlighted??0)?'0':'-1'};
      if(disclosure(i))attrs['aria-expanded']=String(!folded.has(i));
      api.setAttributes(row,attrs);
      const bar=one('bar',row);
      const offset=cost ? mode==='cost'?s.base:tokensBase[i] : s.at;
      const length=(cost ? mode==='cost'?s.cost:number(s.columns.tok) : s.until-s.at)*progress;
      if(bar){
        bar.style.left=(100*offset/range)+'%';bar.style.width=Math.max(.5,100*length/range)+'%';
        bar.style.setProperty('--s',offset);bar.style.setProperty('--d',length);bar.dataset.status=status;
      }
      if(cost){
        Object.entries(s.columns).forEach(([key,value])=>{
          const n=row.querySelector('[data-col="'+key+'"]');if(!n)return;
          const field=one('amount',n)||n;
          field.textContent=progress===1||value==='–'?value:key==='cost'?dollars(s.cost*progress):key==='time'?millis((s.until-s.at)*progress*2.6):compact(number(value)*progress);
          if(key==='cost'||key==='tok')n.style.display=(mode==='cost'&&key==='cost'||mode==='tokens'&&key==='tok')?'':'none';
        });
      }else{
        const label=progress===1?s.text||s.label.split(', ').at(-1):millis(now-s.at);
        all('amount',row).forEach(n=>n.textContent=label);
        const tag=one('tag',row);
        if(tag && tag.offsetWidth){
          const trackWidth=tag.parentElement.clientWidth;
          const end=trackWidth*(offset+length)/range;
          const inside=end+2+tag.offsetWidth>trackWidth;
          tag.dataset.side=inside?'inside':'after';
          tag.style.left=Math.max(0,inside ? end-tag.offsetWidth-2 : end+2)+'px';
        }
      }
    });
    if(cost){
      one('amount',stats[0]).textContent=dollars(spent);one('amount',stats[1]).textContent=compact(input+output);one('sub',stats[1]).textContent=compact(input)+' in · '+compact(output)+' out';
      if(best>=0){let top=one('top');if(!top){stats[2].lastElementChild.replaceChildren();top=api.insert(templates.top,stats[2].lastElementChild);}one('top-name',top).textContent=spans[best].name;one('sub',top).textContent=dollars(maxCost);top.dataset.best=best;}
    }else{
      const llm=spans.filter((s,i)=>s.kind==='LLM call'&&now>=s.at);
      const tools=spans.filter(s=>s.kind==='Tool call'&&now>=s.at);
      let fees=0,tokens=0;
      spans.forEach((s,i)=>{if(disclosure(i))return; fees+=number(s.detail.match(/\nCOST\n\$([\d.]+)/)?.[1])*fracs[i];for(const m of s.detail.matchAll(/\nTOKENS (?:IN|OUT)\n([\d.k]+)/g))tokens+=number(m[1])*fracs[i];});
      [millis(now),dollars(fees),compact(tokens),llm.length,tools.length,spans.filter(s=>s.status==='failed'&&now>=s.until).length].forEach((value,j)=>{const n=one('amount',stats[j])||stats[j].querySelector('dd');n.textContent=value;});
    }
    if(now>=total){const pill=one('pill');if(pill?.dataset.status==='running'){api.setAttributes(pill,{'data-status':'done'});pill.textContent='Done';}}
    if(clock>total+(cost?6000:36000)&&selected==null&&!folded.size)api.reset();
  }
  function toggle(i) { if(folded.has(i))folded.delete(i);else folded.add(i);draw(); }
  return {
    mounted(){clearInterval(timer);nodes.clear();folded.clear();selected=null;highlighted=null;chartScale=null;mode='cost';began=performance.now();one('rows').replaceChildren();draw();timer=setInterval(draw,120);},
    click(e){
      const row=e.target.closest('[data-span-index]'),b=e.target.closest('button');
      if(row){const i=Number(row.dataset.spanIndex);highlighted=i;if(e.target.closest(selector('chev'))&&disclosure(i))toggle(i);else inspect(i);}
      else if(cost&&b?.closest(selector('switch'))){mode=b.textContent.trim().toLowerCase();api.setAttributes(api.stage.querySelector('[data-part="'+prefix+'"]'),{'data-mode':mode});for(const el of b.parentNode.children)api.setAttributes(el,{'aria-pressed':String(el===b)});draw();}
      else if(cost&&b===one('top')&&b){inspect(Number(b.dataset.best));}
      else if(!cost&&selected!=null&&(b===one('close')||!e.target.closest(selector('pop'))))inspect(selected);
      else return;
      return true;
    },
    keydown(e){
      if(e.key==='Escape'&&selected!=null){inspect(selected);return true;}
      const row=e.target.closest('[data-span-index]');if(!row)return;
      const i=Number(row.dataset.spanIndex),ids=[...nodes.keys()].sort((a,b)=>a-b);
      if(['Enter',' '].includes(e.key))inspect(i);
      else if(e.key==='ArrowLeft'&&disclosure(i)&&!folded.has(i)||e.key==='ArrowRight'&&folded.has(i))toggle(i);
      else if(['ArrowDown','ArrowUp','Home','End'].includes(e.key)){highlighted=e.key==='Home'?ids[0]:e.key==='End'?ids.at(-1):ids[Math.max(0,Math.min(ids.length-1,ids.indexOf(i)+(e.key==='ArrowDown'?1:-1)))];draw();nodes.get(highlighted).row.focus();}
      else return;e.preventDefault();return true;
    }
  };
}
