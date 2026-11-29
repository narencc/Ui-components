function installNative(api) {
  const {one,all}=componentParts(api,'ui-aisc');
  let index,mode,timer,swipe,suspended=false;
  const buttons=()=>[...api.stage.querySelectorAll('[data-part="ais-demo__opt"]')];
  function advance(n) {
    const cards=all('card'), stack=one('stack'), len=cards.length;
    index=(n+len)%len;
    const openHeight=one('full',cards[index])?.scrollHeight || cards[index].offsetHeight || 164;
    const height=Math.max(164,openHeight), cycle=mode==='cycle';
    stack.style.height=cycle?(height+104)+'px':'';
    one('nav').style.display=cycle?'none':'';
    for(const [i,card] of cards.entries()){
      const pos=(i-index+len)%len, depth=Math.min(3,pos);
      const slot=pos===0?'open':pos===1?'top':pos===len-1?'bottom':pos<=len/2?'above':'below';
      api.setAttributes(card,{'aria-hidden':String(pos!==0),'data-pos':cycle?null:String(Math.min(4,pos)),'data-slot':cycle?slot:null});
      Object.assign(card.style,{
        transition:api.quiet.matches?'none':'top .42s ease, transform .42s ease, height .42s ease, opacity .32s ease',
        zIndex:String(cycle?(pos===0?3:2):len-pos),
        transform:cycle?'none':'translateY('+(-10*depth)+'px) scale('+(1-depth*.05)+')',
        opacity:String(cycle?Number(['open','top','bottom'].includes(slot)):([1,.85,.6,.35][pos]||0)),
        height:cycle?(slot==='open'?height:44)+'px':'',top:cycle?({open:52,top:0,bottom:height+60,above:-22,below:height+82}[slot])+'px':''
      });
      one('full',card).style.opacity=pos===0?'1':'0';
    }
    one('count').textContent=(index+1)+' / '+len;
    const sr=one('sr');if(sr)sr.textContent=cards[index].ariaLabel;
  }
  function schedule(){
    clearInterval(timer);if(!suspended&&!api.quiet.matches)timer=setInterval(()=>advance(index+1),3300);
  }
  function variant(next){
    mode=next;api.setAttributes(one('stack').parentElement,{'data-variant':mode});
    for(const b of buttons())api.setAttributes(b,{'aria-pressed':String(b.textContent.toLowerCase()===mode)});
    advance(0);schedule();
  }
  return {
    mounted(){index=0;mode='stack';suspended=false;schedule();
      const stack=one('stack');
      stack.addEventListener('pointerenter',()=>{suspended=true;schedule();});
      stack.addEventListener('pointerleave',()=>{suspended=false;schedule();});
    },
    click(e){const b=e.target.closest('button');if(!b)return;
      if(buttons().includes(b))variant(b.textContent.toLowerCase());
      else if(all('btn').includes(b)){advance(index+(b.ariaLabel.startsWith('Next')?1:-1));schedule();}
      return true;
    },
    keydown(e){if(!one('stack').contains(e.target))return;const delta={ArrowLeft:-1,ArrowRight:1,ArrowUp:-1,ArrowDown:1}[e.key];
      if(delta){e.preventDefault();advance(index+delta);schedule();return true;}},
    pointerdown(e){const stack=one('stack');if(!stack.contains(e.target)||e.button!==0)return;
      swipe=e.clientX;stack.setPointerCapture(e.pointerId);
      stack.addEventListener('pointerup',ev=>{const dx=ev.clientX-swipe;if(Math.abs(dx)>35)advance(index+(dx<0?1:-1));schedule();},{once:true});}
  };
}
