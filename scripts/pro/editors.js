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
