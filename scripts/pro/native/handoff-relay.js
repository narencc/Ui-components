function installNative(api){
  const parts=componentParts(api,'ui-hrc'),{one,all,enter}=parts,dialog=diagramDialog(api,parts),times=api.model.native.data,t=api.model.native.templates;
  const starts=[0,1.8,5.1,8,10.5],fees=[.01,.19,.11,.06],notes=['classifying the request','pulling 6 sources','drafting the summary','checking the draft'];
  let at,stamp,playing,timer,rendered,chosen;
  function jump(sec){at=sec;stamp=performance.now();one('log').replaceChildren();rendered=0;draw();}
  function draw(){
    const finished=at>=starts[4],index=finished?3:starts.findIndex((x,i)=>i<4&&at>=x&&at<starts[i+1]);
    const agents=all('agent');let fee=0;
    agents.forEach((button,i)=>{
      const frac=Math.min(1,Math.max(0,(at-starts[i])/(starts[i+1]-starts[i])));fee+=fees[i]*frac;
      const state=frac===1?'done':i===index?'active':'waiting';
      if(button.dataset.state!==state)api.setAttributes(button,{'data-state':state});
      button.ariaLabel=button.ariaLabel.split(' – ')[0]+' – '+(state==='active'?'working':state);
      const fill=all('fill')[i];if(fill){fill.style.transformOrigin='left';fill.style.transform='scaleX('+frac+')';}
    });
    const sum=one('sum');sum.firstElementChild.textContent=at.toFixed(1)+'s';sum.lastElementChild.textContent=fee<.01?'<$0.01':'$'+fee.toFixed(2);
    const log=one('log');while(rendered<times.length&&times[rendered]<=at){const el=api.insert(t[rendered++],log);enter(el);log.scrollTop=log.scrollHeight;}
    one('status').textContent=finished?'Approved in 10.5s · 3 handoffs':!playing?'Paused at '+at.toFixed(1)+'s':one('name',agents[index]).textContent+' · '+notes[index];
    one('btn').textContent=finished?'Replay':playing?'Pause':'Resume';
    one('sr').textContent=finished?'Approved after 10.5s, 3 handoffs.':one('name',agents[index]).textContent+' has the task.';
    if(dialog.element){const el=dialog.element,i=chosen,held=Math.min(starts[i+1]-starts[i],Math.max(0,at-starts[i]));
      one('chip',el).textContent=at<starts[i]?'Waiting':at>=starts[i+1]?'Done':'Working';
      const vals=one('card-stats',el).querySelectorAll('dd');if(vals.length>=3){vals[0].textContent=held?held.toFixed(1)+'s':'–';vals[1].textContent=times.filter(n=>n>=starts[i]&&n<starts[i+1]&&n<=at).length||'–';vals[2].textContent=held?'$'+(fees[i]*held/(starts[i+1]-starts[i])).toFixed(2):'–';}
    }
  }
  function tick(){const now=performance.now();if(playing){at=Math.min(10.5,at+(now-stamp)/1000);if(at===10.5)playing=false;draw();}stamp=now;}
  return {
    mounted(){clearInterval(timer);dialog.close();playing=true;jump(0);timer=setInterval(tick,90);},
    click(e){const b=e.target.closest('button');if(!b)return;
      if(all('agent').includes(b)){chosen=all('agent').indexOf(b);dialog.open(b,t[(at>=starts[chosen]?'detail':'initial')+chosen]);draw();}
      else if(b===one('card-jump')){dialog.close();jump(starts[chosen]);}
      else if(b===one('icon-btn')||b===one('btn')&&at>=10.5){dialog.close();playing=true;jump(0);}
      else if(b===one('btn')){playing=!playing;stamp=performance.now();draw();}
      else return;return true;},
    keydown(e){const agents=all('agent'),i=agents.indexOf(e.target);if(i<0||!['ArrowLeft','ArrowRight'].includes(e.key))return;agents[(i+(e.key==='ArrowLeft'?-1:1)+4)%4].focus();e.preventDefault();return true;}
  };
}
