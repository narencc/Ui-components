  const popup = previewPopups(stage,theme), {part} = popup;
  const find = (key,root=stage)=>root.querySelector(part('ui-clpc__'+key));
  let hue = 0, saturation = 0, brightness, current;
  const clamp = (n, max) => Math.max(0, Math.min(n, max));
  function paint(hex) {
    const rgb=hex.match(/../g).map(channel=>parseInt(channel,16)/255);
    const hi=Math.max(...rgb), lo=Math.min(...rgb), diff=hi-lo;
    if(diff) hue=(60*(hi===rgb[0]?(rgb[1]-rgb[2])/diff:hi===rgb[1]?2+(rgb[2]-rgb[0])/diff:4+(rgb[0]-rgb[1])/diff)+360)%360;
    saturation=hi?diff/hi:saturation; brightness=hi;
    render(hex);
  }
  function render(hex) {
    const panel=popup.panel, field=find('input',panel);
    current=hex.toUpperCase();
    field.removeAttribute('aria-invalid');
    const color='#'+hex.toUpperCase(), value=find('value');
    if(value.lastChild.nodeType===Node.TEXT_NODE)value.lastChild.textContent=color;
    field.value=color.slice(1);
    for(const el of [find('swatch'),find('preview',panel)]) {
      el.style.backgroundColor=color;
      el.style.backgroundImage='linear-gradient('+color+', '+color+')';
    }
    const area=find('area',panel), slider=find('slider',panel);
    area.style.backgroundColor='hsl('+hue+' 100% 50%)';
    const thumb=find('thumb',panel), knob=find('knob',panel);
    Object.assign(thumb.style,{left:100*saturation+'%',top:100*(1-brightness)+'%',right:'auto',bottom:'auto'});
    Object.assign(knob.style,{left:100*hue/360+'%',right:'auto'});
    area.setAttribute('aria-valuenow',String(Math.round(100*saturation)));
    area.setAttribute('aria-valuetext','Saturation '+Math.round(100*saturation)+'%, brightness '+Math.round(100*brightness)+'%');
    slider.setAttribute('aria-valuenow',String(Math.round(hue)));
    const names = [[15,'red'],[45,'orange'],[70,'yellow'],[165,'green'],[195,'cyan'],[255,'blue'],[290,'purple'],[335,'pink'],[361,'red']];
    slider.setAttribute('aria-valuetext',Math.round(hue)+'°, '+names.find(([end])=>Math.round(hue)<end)[1]);
    for(const preset of panel.querySelectorAll('[role=radio]')){
      const selected=presetColor(preset)===color.slice(1);
      preset.setAttribute('aria-checked',String(selected));preset.tabIndex=selected?0:-1;
    }
    const presets=panel.querySelectorAll('[role=radio]');
    if (presets.length && !panel.querySelector('[role=radio][tabindex="0"]')) presets[0].tabIndex=0;
  }
  function presetColor(button) {
    const style=getComputedStyle(button);
    const channels=(style.backgroundImage.match(/rgba?\(([^)]+)/)?.[1] || style.backgroundColor).match(/\d+/g);
    return channels.slice(0,3)
      .map(n=>Number(n).toString(16).padStart(2,'0')).join('').toUpperCase();
  }
  function paintHSV(h,s,v) {
    hue=clamp(h,360);saturation=clamp(s,1);brightness=clamp(v,1);
    const channel=n=>{const k=(n+hue/60)%6;return Math.round(255*brightness*(1-saturation*Math.max(0,Math.min(k,4-k,1)))).toString(16).padStart(2,'0');};
    render([5,3,1].map(channel).join(''));
  }
  function openPicker(panel) {
    const button=find('trigger');
    popup.open(panel,button,{align:'end',gap:6});
    button.setAttribute('aria-controls',panel.id);
    paint(find('value').textContent.match(/[0-9a-f]{6}/i)[0]);
  }
  popup.onMount(()=>{const panel=find('pop');if(panel)openPicker(panel);});
  stage.addEventListener('click',event=>{
    if(event.target.closest(part('ui-clpc__trigger'))) {
      if(popup.panel)popup.close();else openPicker(popup.sample('base',part('ui-clpc__pop')));
    }
    const preset=event.target.closest('[role=radio]');if(preset&&popup.panel)paint(presetColor(preset));
  });
  function commit(field) {
    const value=field.value.trim();
    const digits=/^#?([\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/i.exec(value)?.[1];
    if (digits) {
      paint(digits.length<=4 ? [...digits.slice(0,3)].map(d=>d+d).join('') : digits.slice(0,6));
      return true;
    }
    const rgb=/^rgba?\(([^()]*)\)$/i.exec(value);
    if (!rgb) return false;
    const channels=rgb[1].trim().split(/\s*[,/]\s*|\s+/);
    if (![3,4].includes(channels.length) || !channels.every(n=>/^-?(?:\d+\.?\d*|\.\d+)%?$/.test(n))) return false;
    paint(channels.slice(0,3).map(n=>{
      const value=parseFloat(n)*(n.endsWith('%')?2.55:1);
      return Math.round(clamp(value,255)).toString(16).padStart(2,'0');
    }).join(''));
    return true;
  }
  stage.addEventListener('input',event=>{
    const field=event.target;
    if (field!==find('input')) return;
    field.removeAttribute('aria-invalid');
    const draft=field.value;
    if (/^(?:#?(?:[\da-f]{6}|[\da-f]{8})|rgba?\(.*\))$/i.test(draft.trim())) {
      commit(field);
      field.value=draft;
    }
  });
  stage.addEventListener('focusout',event=>{
    if (event.target!==find('input') || !popup.panel) return;
    if (!commit(event.target)) event.target.value=current;
    event.target.removeAttribute('aria-invalid');
  });
  stage.addEventListener('pointerdown',event=>{
    const slider=event.target.closest('[role=slider]');if(!slider)return;
    event.preventDefault();slider.setPointerCapture(event.pointerId);
    function update(e){
      const r=slider.getBoundingClientRect(),x=Math.max(0,Math.min(1,(e.clientX-r.left)/r.width));
      if(slider===find('slider'))paintHSV(x*360,saturation,brightness);
      else paintHSV(hue,x,1-(e.clientY-r.top)/r.height);
    }
    update(event);slider.addEventListener('pointermove',update);
    slider.addEventListener('lostpointercapture',()=>slider.removeEventListener('pointermove',update),{once:true});
  });
  stage.addEventListener('keydown',event=>{
    const el=event.target, key=event.key;
    if (el===find('input') && key==='Enter') {
      event.preventDefault();
      if (!commit(el)) el.setAttribute('aria-invalid','true');
      return;
    }
    if (!el.matches('[role=slider],[role=radio]')) return;
    const right=getComputedStyle(el).direction==='rtl' ? -1 : 1;
    if (el.matches('[role=radio]')) {
      const presets=[...popup.panel.querySelectorAll('[role=radio]')];
      const delta={ArrowRight:right,ArrowLeft:-right,ArrowDown:1,ArrowUp:-1};
      let index=presets.indexOf(el);
      if (key==='Home') index=0;
      else if (key==='End') index=presets.length-1;
      else if (key in delta) index=(index+delta[key]+presets.length)%presets.length;
      else return;
      event.preventDefault();
      presets[index].focus();presets[index].click();
      return;
    }
    const step=event.shiftKey ? 10 : 1;
    const dx={ArrowRight:right*step,ArrowLeft:-right*step};
    const dy={ArrowUp:step,ArrowDown:-step,PageUp:10,PageDown:-10};
    if (!(key in dx || key in dy || key==='Home' || key==='End')) return;
    event.preventDefault();
    if (el===find('slider')) {
      const next=key==='Home'?0:key==='End'?360:Math.round(hue)+(dx[key]??dy[key]);
      paintHSV(next,saturation,brightness);
    } else {
      const nextS=key==='Home'?0:key==='End'?100:Math.round(saturation*100)+(dx[key]||0);
      paintHSV(hue,nextS/100,(Math.round(brightness*100)+(dy[key]||0))/100);
    }
  });
