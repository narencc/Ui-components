// Editable spreadsheet with a rectangular selection, TSV clipboard and independent undo/redo.
function installTable({stage,pause}) {
  const cells=()=>[...stage.querySelectorAll('tbody tr')].map(row=>[...row.querySelectorAll('td[data-type]')]);
  const valueNode=cell=>cell.querySelector('[data-part$="__name-text"],[data-part$="__tag"],[data-part$="__link"],[data-part$="__text"]')||cell;
  const history=[],future=[];
  let anchor=[0,0],end=[0,0],dragging=false,editor=null;
  const table=()=>stage.querySelector('tbody');let rowTemplate;
  function buttons() {
    for(const button of stage.querySelectorAll('button[aria-label]')){
      if(/^Undo/.test(button.ariaLabel))button.disabled=!history.length;
      if(/^Redo/.test(button.ariaLabel))button.disabled=!future.length;
    }
  }
  function syncSelection(){
    const selected=[...stage.querySelectorAll('tbody [role=checkbox][aria-checked=true]')];
    const all=stage.querySelector('thead [role=checkbox]'),total=stage.querySelectorAll('tbody tr').length;
    if(all)all.setAttribute('aria-checked',selected.length===0?'false':selected.length===total?'true':'mixed');
    const footer=stage.querySelector('[data-part$="__foot"]');
    let tools=footer.querySelector('[data-selection-tools]');
    if(!selected.length){tools?.remove();return}
    if(!tools){
      tools=document.createElement('span');tools.dataset.selectionTools='';footer.append(tools);
      const counter=document.createElement('span');tools.append(counter);
      for(const text of ['Clear','Delete']){
        const b=document.createElement('button');b.type='button';b.textContent=text;tools.append(b);
        b.onclick=()=>{const items=[...stage.querySelectorAll('tbody [role=checkbox][aria-checked=true]')];if(text==='Delete')remember();
          for(const box of items){const row=box.closest('tr');if(text==='Delete')row.remove();else {box.setAttribute('aria-checked','false');row.removeAttribute('data-local-selected')}}
          syncSelection();buttons();
        };
      }
    }
    tools.firstChild.textContent=selected.length+' selected';
  }
  function remember(){history.push(table().cloneNode(true));if(history.length>100)history.shift();future.length=0;buttons()}
  function restore(redo){const from=redo?future:history,to=redo?history:future;if(!from.length)return;to.push(table().cloneNode(true));table().replaceWith(from.pop());select(end);syncSelection();buttons()}
  function selection(){return [Math.min(anchor[0],end[0]),Math.max(anchor[0],end[0]),Math.min(anchor[1],end[1]),Math.max(anchor[1],end[1])]}
  function select(pos,extend=false,focus=true){
    const rows=cells();if(!rows.length)return;
    end=[Math.max(0,Math.min(rows.length-1,pos[0])),Math.max(0,Math.min(rows[0].length-1,pos[1]))];
    if(!extend)anchor=end.slice();
    const [r0,r1,c0,c1]=selection();
    rows.forEach((row,r)=>row.forEach((cell,c)=>{cell.toggleAttribute('data-local-range',r>=r0&&r<=r1&&c>=c0&&c<=c1);cell.tabIndex=r===end[0]&&c===end[1]?0:-1}));
    if(focus)rows[end[0]][end[1]].focus({preventScroll:true});
  }
  function coordinates(cell){const rows=cells();const r=rows.findIndex(row=>row.includes(cell));return [r,rows[r]?.indexOf(cell)??-1]}
  function set(cell,text){valueNode(cell).textContent=text;if(cell.dataset.type==='title')cell.parentElement.querySelector('[role=checkbox]')?.setAttribute('aria-label','Select '+text)}
  function edit(cell,initial){
    if(editor)return;
    pause();const target=valueNode(cell),previous=target.textContent;
    const input=document.createElement('input');input.value=initial??previous;input.setAttribute('aria-label','Edit '+previous);target.replaceChildren(input);editor=input;
    function finish(save){if(editor!==input)return;editor=null;const text=input.value;target.textContent=previous;if(save&&previous!==text){remember();set(cell,text)}select(coordinates(cell))}
    input.addEventListener('blur',()=>finish(true));input.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Escape'||e.key==='Enter'||e.key==='Tab'){e.preventDefault();finish(e.key!=='Escape');if(e.key==='Tab')select([end[0],end[1]+(e.shiftKey?-1:1)])}});
    input.focus();if(initial===undefined)input.select();
  }
  function addRow(){const body=table(),row=(body.lastElementChild||rowTemplate).cloneNode(true);row.querySelectorAll('td[data-type]').forEach(cell=>set(cell,''));row.querySelector('[role=checkbox]')?.setAttribute('aria-checked','false');body.append(row);return row}
  stage.addEventListener('dblclick',e=>{const c=e.target.closest('td[data-type]');if(c)edit(c)});
  stage.addEventListener('copy',e=>{if(editor)return;const [r0,r1,c0,c1]=selection();const t=cells().slice(r0,r1+1).map(r=>r.slice(c0,c1+1).map(c=>valueNode(c).textContent).join('\t')).join('\n');e.clipboardData.setData('text/plain',t);e.preventDefault()});
  stage.addEventListener('paste',e=>{if(editor)return;const text=e.clipboardData.getData('text/plain');if(!text)return;e.preventDefault();remember();const [r,,c]=selection();for(const [i,line] of text.replace(/\r/g,'').split('\n').entries()){while(cells().length<=r+i)addRow();line.split('\t').forEach((v,j)=>{const cell=cells()[r+i]?.[c+j];if(cell)set(cell,v)})}select([r,c])});
  window.addEventListener('pointerup',()=>dragging=false);
  return {
    mounted(){rowTemplate=table()?.lastElementChild?.cloneNode(true)},
    pointerdown(e){const c=e.target.closest('td[data-type]');if(c&&!editor){pause();dragging=true;select(coordinates(c),e.shiftKey)}},
    pointerover(e){const c=e.target.closest('td[data-type]');if(dragging&&c)select(coordinates(c),true,false)},
    click(e){const b=e.target.closest('button'),c=e.target.closest('td[data-type]'),h=e.target.closest('th[data-type]');
      if(c){e.preventDefault();return true}
      if(h){remember();const col=h.cellIndex-1,asc=h.getAttribute('aria-sort')!=='ascending';for(const title of h.parentElement.children)title.removeAttribute('aria-sort');h.setAttribute('aria-sort',asc?'ascending':'descending');const rows=[...table().rows].sort((a,b)=>valueNode(a.cells[col+1]).textContent.localeCompare(valueNode(b.cells[col+1]).textContent,undefined,{numeric:true})*(asc?1:-1));table().append(...rows);return true}
      if(b?.matches('[role=checkbox]')){const checked=b.getAttribute('aria-checked')!=='true';const boxes=b.closest('thead')?stage.querySelectorAll('[role=checkbox]'):[b];for(const box of boxes){box.setAttribute('aria-checked',String(checked));box.closest('tr')?.toggleAttribute('data-local-selected',checked)}syncSelection();return true}
      if(!b)return false;
      if(/^Undo|^Redo/.test(b.ariaLabel||'')){restore(/^Redo/.test(b.ariaLabel));return true}
      if(b.textContent.trim()==='Add row'){remember();addRow();select([cells().length-1,0]);edit(cells().at(-1)[0]);return true}
    },
    keydown(e){if(editor||!e.target.closest('table'))return false;
      const dirs={ArrowDown:[1,0],ArrowUp:[-1,0],ArrowLeft:[0,-1],ArrowRight:[0,1],Tab:[0,e.shiftKey?-1:1]};
      if(dirs[e.key]){e.preventDefault();const d=dirs[e.key];select([end[0]+d[0],end[1]+d[1]],e.shiftKey&&e.key!=='Tab');return true}
      if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='z'){e.preventDefault();restore(e.shiftKey);return true}
      if(e.key==='Delete'||e.key==='Backspace'){e.preventDefault();remember();stage.querySelectorAll('[data-local-range]').forEach(c=>set(c,''));return true}
      if(e.key==='Enter'||e.key==='F2'||(e.key.length===1&&!e.ctrlKey&&!e.metaKey)){e.preventDefault();edit(cells()[end[0]][end[1]],e.key.length===1?e.key:undefined);return true}
    }
  };
}

function installPlan({stage,pause,reset,quiet}) {
  const find=(node,s)=>node.querySelector('[data-part~="ui-plc__'+s+'"]');
  const steps=()=>[...stage.querySelectorAll('[data-part~="ui-plc__step"]')];
  let timer,dragged,template,editing=false,running=false;
  function refresh(){const rows=steps();rows.forEach((row,i)=>{find(row,'num').textContent=i+1;find(row,'remove')?.setAttribute('aria-label','Remove step '+(i+1)+': '+find(row,'name').textContent)});find(stage,'state-label').textContent='Plan · '+rows.length+' steps'}
  function move(row,before){const old=row.getBoundingClientRect();row.parentNode.insertBefore(row,before);refresh();if(!quiet.matches)row.animate([{transform:'translateY('+(old.top-row.getBoundingClientRect().top)+'px)'},{transform:'none'}],{duration:180,easing:'ease-out'});row.focus()}
  function rename(row){if(editing||running)return;pause();editing=true;const name=find(row,'name'),old=name.textContent,input=document.createElement('input');input.value=old;input.setAttribute('aria-label','Step name');name.replaceChildren(input);const finish=save=>{if(!editing)return;editing=false;name.textContent=(save&&input.value.trim())||old;refresh();row.focus()};input.onblur=()=>finish(true);input.onkeydown=e=>{if(['Enter','Escape'].includes(e.key)){e.preventDefault();e.stopPropagation();finish(e.key==='Enter')}};input.focus();input.select()}
  function add(){const input=stage.querySelector('input[placeholder="Add step"]');if(!input?.value.trim()||running)return;
    const row=(template||steps()[0]).cloneNode(true);find(row,'name').textContent=input.value.trim();find(row,'sub')?.replaceChildren();find(stage,'list').append(row);input.value='';refresh();input.focus()}
  function run(){if(running||!steps().length)return;pause();running=true;let i=0;const rows=steps(),btn=find(stage,'run');btn.disabled=true;
    function advance(){if(!running||!rows[0].isConnected){clearTimeout(timer);return}if(i>0){rows[i-1].removeAttribute('aria-current');find(rows[i-1],'num').textContent='✓'}
      if(i===rows.length){find(stage,'state-label').textContent='Completed · '+i+' steps';btn.disabled=false;btn.textContent='Run again';running=false;return}
      rows[i].setAttribute('aria-current','step');find(rows[i],'num').textContent='…';find(stage,'state-label').textContent='Running · Step '+(i+1)+' of '+rows.length;i++;timer=setTimeout(advance,1300)}advance()}
  stage.addEventListener('dblclick',e=>{const row=e.target.closest('[data-part~="ui-plc__step"]');if(row)rename(row)});
  stage.addEventListener('dragstart',e=>{dragged=e.target.closest('li');if(dragged)e.dataTransfer.setData('text/plain',find(dragged,'name').textContent)});
  stage.addEventListener('dragover',e=>{if(dragged)e.preventDefault()});
  stage.addEventListener('drop',e=>{if(!dragged)return;e.preventDefault();const row=e.target.closest('li');if(row&&row!==dragged)move(dragged,row);dragged=null});
  return {
    pointerdown(e){const row=e.target.closest('li');if(row&&!running){row.draggable=true;template??=row.cloneNode(true)}},
    click(e){const row=e.target.closest('li'),b=e.target.closest('button');if(!b)return !!row;
      if(row&&b===find(row,'remove')){if(!running){template??=row.cloneNode(true);const name=find(row,'name').textContent;row.remove();refresh();const sr=find(stage,'sr');if(sr)sr.textContent='Removed “'+name+'”'}return true}
      if(b===find(stage,'run')){run();return true}
      if(b.textContent.trim()==='Cancel'){clearTimeout(timer);running=false;reset();return true}
    },
    keydown(e){if(e.target.placeholder==='Add step'&&e.key==='Enter'){e.preventDefault();add();return true}
      const row=e.target.closest('li');if(!row||editing||running)return false;
      if(e.altKey&&['ArrowUp','ArrowDown'].includes(e.key)){e.preventDefault();if(e.key==='ArrowUp'&&row.previousElementSibling)move(row,row.previousElementSibling);else if(e.key==='ArrowDown'&&row.nextElementSibling)move(row,row.nextElementSibling.nextElementSibling);return true}
      if(e.key==='Enter'){e.preventDefault();rename(row);return true}
      if(e.key==='Delete'){template??=row.cloneNode(true);row.remove();refresh();return true}
    }
  };
}
