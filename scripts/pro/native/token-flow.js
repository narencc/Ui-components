function installNative(api){
  const parts=componentParts(api,'ui-tflc'),{one,all,radio}=parts,dialog=diagramDialog(api,parts),{names,inputs,outputs}=api.model.native.data,t=api.model.native.templates;
  const rates=[.006,.005,.0006],sum=a=>a.reduce((n,v)=>n+v,0),pretty=n=>n>=100000?Math.round(n/1000)+'K':n>=1000?(n/1000).toFixed(1)+'K':String(Math.round(n));
  let unit,start,timer,selected,values,fees;
  function details(){
    const box=dialog.element;if(!box||selected==null)return;
    const stats=one('stats',box).querySelectorAll('dd');const total=sum(values.slice(0,6)),cash=sum(fees.slice(0,6));
    [pretty(values[selected]),'$'+fees[selected].toFixed(2),Math.round(100*(unit==='tokens'?values[selected]/(total||1):fees[selected]/(cash||1)))+'%'].forEach((v,i)=>{if(stats[i])stats[i].textContent=v;});
  }
  function draw(){
    const elapsed=(performance.now()-start)/1000;
    const matrix=inputs.map((row,i)=>row.map((n,j)=>{const delay=[0,0,.55,.85,.3,.15][i]+j*.6,period=[3,3,15,16,11,7][i];return n*Math.min(1,Math.max(0,(elapsed-delay)/period));}));
    const outgoing=outputs.map(row=>row.map((n,j)=>{const denom=sum(outputs.map(r=>r[j]));return (n/(denom||1))*sum(matrix.map(r=>r[j]));}));
    const tokens=matrix.map(sum),models=rates.map((_,j)=>sum(matrix.map(r=>r[j]))),outTokens=outgoing.map(sum);
    values=[...tokens,...models,...outTokens];
    fees=[...matrix.map(row=>sum(row.map((n,j)=>n*rates[j]/1000))),...models.map((n,j)=>n*rates[j]/1000),...outgoing.map(row=>sum(row.map((n,j)=>n*rates[j]/1000)))];
    const total=sum(tokens),cash=sum(fees.slice(0,6));
    one('big').textContent=unit==='tokens'?pretty(total):'$'+cash.toFixed(2);one('unit').textContent=unit==='tokens'?'tokens':'';one('other').textContent=unit==='tokens'?'$'+cash.toFixed(2):pretty(total)+' tokens';
    const cards=all('card');cards.forEach((b,i)=>{
      const percent=Math.round(100*(unit==='tokens'?values[i]/(total||1):fees[i]/(cash||1))),text=pretty(values[i]),cost='$'+fees[i].toFixed(2);
      const meta=one('meta',b);if(meta)meta.textContent=unit==='tokens'?text+'  '+cost:cost+'  '+text;
      const share=one('share',b);if(share)share.textContent=percent+'% of all';
      b.ariaLabel=names[i]+', '+text+' tokens, '+cost+', '+percent+'% of all';b.style.opacity=dialog.element&&i!==selected?'.74':'1';
    });
    const svg=one('svg');if(svg&&cards.length===12){
      const group=one('bands',svg);if(group){
        let index=0;
        const col=[...matrix.map((row,i)=>row.map((n,j)=>[i,j+6,n])),...outgoing.map((row,i)=>row.map((n,j)=>[j+6,i+9,n]))].flat();
        const visible=col.filter((edge,k)=>{const from=edge[0],to=edge[1];return from<6?inputs[from][to-6]>0:outputs[to-9][from-6]>0;});
        for(const lane of all('lane',group)){
          const edge=visible[index++];if(!edge)continue;const [src,dst,v]=edge,from=cards[src],to=cards[dst];
          const x=parseFloat(from.style.left)+from.offsetWidth,y=parseFloat(from.style.top)+from.offsetHeight/2,X=parseFloat(to.style.left),Y=parseFloat(to.style.top)+to.offsetHeight/2,c=(x+X)/2;
          const thick=Math.max(.6,Math.min(24,68*v/(total||1))),path='M'+x+' '+(y-thick/2)+' C'+c+' '+(y-thick/2)+' '+c+' '+(Y-thick/2)+' '+X+' '+(Y-thick/2)+' v'+thick+' C'+c+' '+(Y+thick/2)+' '+c+' '+(y+thick/2)+' '+x+' '+(y+thick/2)+' Z';
          const band=one('band',lane);if(band)band.setAttribute('d',path);lane.style.opacity=dialog.element&&src!==selected&&dst!==selected?'.18':'1';
        }
      }
    }
    details();if(elapsed>24&&!dialog.element)start=performance.now();
  }
  return {
    mounted(){clearInterval(timer);dialog.close();start=performance.now();unit='tokens';selected=null;draw();timer=setInterval(draw,140);},
    click(e){const b=e.target.closest('button');
      if(b&&all('opt').includes(b)){unit=b.dataset.unit;radio(all('opt'),b);draw();return true;}
      if(b&&all('card').includes(b)){selected=all('card').indexOf(b);dialog.open(b,t[names[selected]]);draw();return true;}
    },
    keydown(e){const cards=all('card'),i=cards.indexOf(e.target);if(i<0||!['ArrowRight','ArrowLeft','ArrowDown','ArrowUp'].includes(e.key))return;
      const delta=e.key==='ArrowUp'?-1:e.key==='ArrowDown'?1:e.key==='ArrowRight'?3:-3;cards[Math.max(0,Math.min(cards.length-1,i+delta))].focus();e.preventDefault();return true;}
  };
}
