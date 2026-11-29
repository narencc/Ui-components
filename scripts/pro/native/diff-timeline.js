function installNative(api){
  const {one,all,enter}=componentParts(api,'ui-dtlc'),edits=api.model.native.data,t=api.model.native.templates;
  const range=240,max=400,byPath=new Map();
  let start,timer,point,pinned,rendered;
  function tip(i){
    one('tip')?.remove();point=i;if(i==null)return;
    const el=api.insert(t[i],one('main'));const panel=one('main').getBoundingClientRect();
    el.style.left=Math.max(0,Math.min(panel.width-el.offsetWidth,panel.width*edits[i].at/range))+'px';el.style.zIndex=3;el.style.display='block';
  }
  function draw(){
    const sec=Math.min(range,(performance.now()-start)/70),due=edits.filter(ed=>ed.at<=sec);
    const totals={add:0,del:0},pts={add:[[0,0]],del:[[0,0]],net:[[0,0]]};
    byPath.clear();due.forEach(ed=>{const file=byPath.get(ed.file)||[0,0];file[0]+=ed.add;file[1]+=ed.del_;byPath.set(ed.file,file);totals.add+=ed.add;totals.del+=ed.del_;
      pts.add.push([ed.at,totals.add]);pts.del.push([ed.at,totals.del]);pts.net.push([ed.at,totals.add-totals.del]);});
    one('add').textContent='+'+totals.add;one('del').textContent='−'+totals.del;one('across').textContent='across '+byPath.size+' file'+(byPath.size===1?'':'s');
    all('key').at(-1).textContent='Net +'+(totals.add-totals.del);
    if(due.length!==rendered){
      rendered=due.length;const list=one('scroll').querySelector('ul');list.replaceChildren();
      for(const [path,[a,b]] of byPath){
        const row=api.insert(t.row,list),cut=path.lastIndexOf('/')+1;one('dir',row).textContent=path.slice(0,cut);one('file',row).textContent=path.slice(cut);one('path',row).title=path;
        all('full',row).forEach((f,i)=>f.textContent=(i?'−':'+')+(i?b:a));all('brief',row).forEach((f,i)=>f.textContent=(i?'−':'+')+(i?b:a));
        one('bar',row).style.width=Math.max(2,100*(a+b)/Math.max(50,totals.add+totals.del))+'%';row.dataset.path=path;
      }
      one('status').textContent=due.length?'Editing '+due.at(-1).file:'Waiting for the first edit…';
    }
    const svg=one('svg'),w=one('chart').clientWidth||524,h=156;
    svg.setAttribute('viewBox','0 0 '+w+' '+h);svg.setAttribute('width',w);
    const lines={};for(const k of Object.keys(pts)){
      const series=pts[k],pair=series.at(-1);const path=series.concat([[sec,pair[1]]]).map(([x,y],j)=>(j?'L':'M')+(w*x/range).toFixed(1)+' '+(h-y/max*h).toFixed(1)).join(' ');lines[k]=path;
    }
    all('line',svg).forEach(el=>el.setAttribute('d',lines[el.dataset.kind]));[...svg.children].filter(n=>n.tagName.toLowerCase()==='path'&&!n.dataset.part).forEach((p,i)=>p.setAttribute('d',lines[i?'del':'add']+' L '+(sec/range*w)+' '+h+' L 0 '+h+' Z'));
    all('dot').forEach(el=>{el.style.left=100*sec/range+'%';el.style.top=(h-totals[el.dataset.kind]/max*h)+'px';});
    if(sec===range&&point==null&&(performance.now()-start)>20500)api.reset();
  }
  function locate(e){const rect=one('chart').getBoundingClientRect(),s=range*(e.clientX-rect.left)/rect.width;return edits.reduce((best,ed,i)=>Math.abs(ed.at-s)<Math.abs(edits[best].at-s)?i:best,0);}
  api.stage.addEventListener('pointermove',e=>{if(!pinned&&one('chart')?.contains(e.target)){const i=locate(e);if(i!==point)tip(i);}});
  api.stage.addEventListener('pointerleave',()=>{if(!pinned)tip(null);});
  return {
    mounted(){clearInterval(timer);start=performance.now();point=null;pinned=false;rendered=-1;const chart=one('chart');if(!one('svg'))api.insert(t.chart,chart);draw();timer=setInterval(draw,100);},
    click(e){const row=e.target.closest('[data-path]');if(row){tip(edits.findIndex(x=>x.file===row.dataset.path));pinned=true;}
      else if(one('chart').contains(e.target)){pinned=!pinned;tip(locate(e));}else return;return true;},
    keydown(e){if(e.target!==one('main'))return;
      if(e.key==='Escape'){pinned=false;tip(null);}
      else if(e.key==='Enter'){pinned=!pinned;tip(point??0);}
      else if(['Home','End','ArrowLeft','ArrowRight'].includes(e.key)){tip(e.key==='Home'?0:e.key==='End'?edits.length-1:Math.max(0,Math.min(edits.length-1,(point??-1)+(e.key==='ArrowLeft'?-1:1))));}
      else return;e.preventDefault();return true;}
  };
}
