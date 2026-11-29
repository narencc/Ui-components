function installNative(api){
  const {one,all,enter}=componentParts(api,'ui-atgc'),t=api.model.native.templates;
  const data=api.model.native.data,baseWidth=566,total=46,svgNS='http://www.w3.org/2000/svg';
  let tracks,started,frame,prior,label,locked,focused;
  const clock=s=>'0:'+String(Math.floor(s)).padStart(2,'0');
  function dismiss(){one('tip')?.remove();focused=null;locked=false;}
  function inspect(track,keep){
    if(!track)return;
    if(focused===track){locked=locked||keep;return;}
    dismiss();focused=track;locked=keep;
    const tip=api.insert(t.tip,one('plot')),head=one('tip-head',tip),entry=track.data;
    if(track.hand){
      const m=entry.label.match(/^(.+?) handed “(.+)” to (.+) at (\d+:\d+)$/);
      head.textContent=m[1]+' → '+m[3];one('tip-label',tip).textContent=m[2];one('tip-meta',tip).textContent='Handed over at '+m[4];
    }else{
      head.textContent=track.person;one('tip-label',tip).textContent=track.action;one('tip-meta',tip).textContent=entry.label.split(', from ')[1];
    }
    const w=one('plot').clientWidth;tip.style.left=Math.min(Math.max(2,track.el.offsetLeft-tip.offsetWidth/2),w-tip.offsetWidth)+'px';
    tip.style.top=Math.max(0,track.el.offsetTop+track.el.offsetHeight+4)+'px';enter(tip);
  }
  function build(){
    const list=one('steps'),svg=one('svg');list.replaceChildren();svg.replaceChildren();svg.setAttribute('viewBox','0 0 566 384');svg.setAttribute('preserveAspectRatio','none');svg.style.width='100%';
    tracks=data.map((item,i)=>{
      const hand=item.kind.endsWith('hand'),el=api.insert(hand?t['h'+i]:t.step,list),start=hand?parseFloat(item.label.split(' at 0:')[1]):item.x/baseWidth*total;
      el.ariaLabel=item.label;el.dataset.track=i;el.style.left=item.x/baseWidth*100+'%';el.style.top=item.y+'px';el.style.height=item.h+'px';el.style.width=item.w/baseWidth*100+'%';el.style.setProperty('--ui-atgc-c',item.color);
      const track={el,hand,start,end:start+item.w/baseWidth*total,data:item};
      if(!hand){
        const [person,,action]=item.label.split(', ');track.person=person;track.action=action;
        el.dataset.state=item.state;el.textContent=item.text;
        const g=document.createElementNS(svgNS,'g');g.style.color=item.color;g.style.setProperty('--ui-atgc-c',item.color);
        const area=document.createElementNS(svgNS,'path'),line=document.createElementNS(svgNS,'path');g.append(area,line);svg.append(g);
        area.setAttribute('fill','currentColor');area.setAttribute('opacity','.16');
        line.setAttribute('stroke','currentColor');line.setAttribute('stroke-width','1.7');line.setAttribute('fill','none');Object.assign(track,{area,line});
      }
      el.hidden=true;el.style.display='none';el.onfocus=()=>inspect(track,false);return track;
    });
  }
  function tick(now){
    let time=(now-started)/390;if(time>49){started=now;time=0;dismiss();}
    time=Math.min(total,time);const statuses={};let waiting=false;
    tracks.forEach(track=>{
      const {start,end,el,data:d}=track,visible=time>=start;
      if(visible!==track.visible){track.visible=visible;el.hidden=!visible;el.style.display=visible?'':'none';}
      if(!visible){if(track.area){track.area.removeAttribute('d');track.line.removeAttribute('d');}return;}
      if(track.hand)return;
      const f=Math.min(1,(time-start)/(end-start||1)),w=d.w*f,x=d.x,y=d.y+3,b=d.y+d.h,corner=Math.min(4,w/2);
      const path='M '+x+' '+b+' L '+x+' '+(y+corner)+' Q '+x+' '+y+' '+(x+corner)+' '+y+' H '+(x+w);
      track.area.setAttribute('d',path+' V '+b+' Z');track.line.setAttribute('d',path+(f===1?' V '+b:''));
      el.style.width=w/baseWidth*100+'%';if(f<1){statuses[track.person]=track.action;waiting||=d.state==='waiting';}
    });
    all('who').forEach((who,i)=>{const name=one('name',who).textContent;one('status',who).textContent=statuses[name]||(i?'Idle':'');});
    const pct=100*time/total;one('now').style.left=one('now-pill').style.left=pct+'%';const next=clock(time);
    if(next!==prior||waiting!==label){one('sum').textContent=next+(waiting?' · Needs you':'');one('now-pill').textContent=next;prior=next;label=waiting;}
    frame=requestAnimationFrame(tick);
  }
  return {
    mounted(){cancelAnimationFrame(frame);dismiss();build();prior='';label=false;started=performance.now();one('plot').onpointerleave=()=>{if(!locked)dismiss();};frame=requestAnimationFrame(tick);},
    pointerover(e){const el=e.target.closest('[data-track]');if(el&&!locked)inspect(tracks[Number(el.dataset.track)],false);},
    click(e){const el=e.target.closest('[data-track]');if(!el){dismiss();return;}const track=tracks[Number(el.dataset.track)];if(locked&&focused===track)dismiss();else inspect(track,true);return true;},
    keydown(e){
      if(e.key==='Escape'){dismiss();return true;}const el=e.target.closest('[data-track]');if(!el)return;
      if(e.key==='Enter'||e.key===' '){e.preventDefault();inspect(tracks[Number(el.dataset.track)],true);return true;}
      if(!['ArrowLeft','ArrowRight'].includes(e.key))return;
      const visible=tracks.filter(x=>x.visible).sort((a,b)=>a.start-b.start),i=visible.findIndex(tr=>tr.el===el);
      e.preventDefault();visible[(i+(e.key==='ArrowRight'?1:-1)+visible.length)%visible.length].el.focus();return true;
    }
  };
}
