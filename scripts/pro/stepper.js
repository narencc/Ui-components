function installStepper({stage,model,render,setAttributes,pause}) {
  let step=0,workspace='',url='',customUrl=false,emails=[],plan=1,busy=false;
  const part=(s,node=stage)=>node.querySelector('[data-part~="ui-stpc__'+s+'"]');
  const all=s=>[...stage.querySelectorAll('[data-part~="ui-stpc__'+s+'"]')];
  function tags(){
    const box=part('tags');if(!box)return;
    for(const tag of box.querySelectorAll('[data-email]'))tag.remove();
    for(const email of emails){const tag=document.createElement('button');tag.type='button';tag.dataset.email=email;tag.textContent=email+' ×';tag.setAttribute('aria-label','Remove '+email);box.insertBefore(tag,box.firstChild)}
  }
  function addEmail(){const field=part('tags-input');if(!field||!field.value.trim())return true;
    const values=field.value.trim().split(/[,;\s]+/).filter(Boolean);
    if(values.some(v=>!/^\S+@[^\s@.]+(?:\.[^\s@.]+)+$/.test(v))){field.setCustomValidity('Enter a valid email address');field.reportValidity();return false}
    emails=[...new Set([...emails,...values])];field.value='';tags();return true;
  }
  function choose(index){plan=index;all('choice').forEach((b,i)=>{setAttributes(b,{'aria-checked':String(index===i),'data-selected':index===i?'true':null});b.tabIndex=index===i?0:-1})}
  function textValues(node,values){
    const walker=document.createTreeWalker(node,NodeFilter.SHOW_TEXT);
    while(walker.nextNode()){let text=walker.currentNode.data;for(const [a,b] of values)text=text.split(a).join(b);walker.currentNode.data=text}
  }
  function go(next){
    step=next;pause();render(model.forms[step]);
    part('viewport')?.style.removeProperty('height');
    if(step===0){stage.querySelector('input[placeholder="Acme Inc."]').value=workspace;stage.querySelector('input[placeholder=acme]').value=url}
    if(step===1)tags();
    if(step===2)choose(plan);
    if(step===3||step===4){
      textValues(stage,[['Example Studio',workspace],['example-studio',url],['maya@example.com',emails.join(', ')],['1 invite is',emails.length===1?'1 invite is':emails.length+' invites are'],['1 invite',emails.length===1?'1 invite':emails.length+' invites'],['Pro · $12',['Free · $0','Pro · $12','Business · $24'][plan]]]);
    }
    if(step===3){
      const rows=all('review-row'),team=rows[1]?.querySelector('dd'),choice=rows[2]?.querySelector('dd');
      if(team){const sub=team.querySelector('span');team.replaceChildren(emails.length+' '+(emails.length===1?'invite':'invites'));if(sub)team.append(sub)}
      if(choice){const sub=choice.querySelector('span');choice.replaceChildren(['Free','Pro','Business'][plan]);if(sub){sub.textContent=' · '+['$0','$12 / seat','$24 / seat'][plan];choice.append(sub)}}
    }
    if(step===0){const primary=stage.querySelector('[type=submit]');if(primary){primary.disabled=false;primary.removeAttribute('aria-disabled')}}
    if(step>0&&step<4){const back=stage.querySelector('button[data-part*="btn-ghost"]');if(back){back.disabled=false;back.removeAttribute('data-hidden');back.style.visibility='visible';back.style.opacity='1';back.style.pointerEvents='auto'}}
    const title=part('heading');if(title){title.tabIndex=-1;title.focus({preventScroll:true})}
  }
  function next(){
    if(busy)return;
    if(step===0){
      const [name,link]=stage.querySelectorAll('input');
      workspace=name.value.trim();url=link.value.trim();
      let invalid=null;
      for(const old of stage.querySelectorAll('[data-validation]'))old.remove();
      for(const [field,ok,message] of [[name,!!workspace,'Give your workspace a name'],[link,url.length>=3&&/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(url),url.length<3?'Use at least 3 characters':'Use lowercase letters, numbers and dashes']]){
        field.setCustomValidity(ok?'':message);field.setAttribute('aria-invalid',String(!ok));
        if(!ok){const error=document.createElement('small');error.dataset.validation='';error.textContent=message;error.setAttribute('role','alert');(field.closest('[data-part$="__field"]')||field.parentElement).append(error);invalid??=field}
      }
      if(invalid){invalid.focus();return}
    }
    if(step===1&&!addEmail())return;
    if(step===3){busy=true;const submit=stage.querySelector('[type=submit]');submit.disabled=true;submit.textContent='Creating…';setTimeout(()=>{busy=false;go(4)},650);return}
    go(Math.min(4,step+1));
  }
  stage.addEventListener('submit',e=>{e.preventDefault();next()});
  return {
    mounted(){step=0;workspace='';url='';customUrl=false;emails=[];plan=1;busy=false;go(0)},
    input(e){e.target.setCustomValidity?.('');if(step===0){const [name,link]=stage.querySelectorAll('input');if(e.target===link)customUrl=true;if(e.target===name&&!customUrl)link.value=name.value.toLowerCase().trim().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');const next=stage.querySelector('[type=submit]');if(next){next.disabled=false;next.removeAttribute('aria-disabled')}}},
    click(e){
      const b=e.target.closest('button');if(!b)return false;e.preventDefault();
      if(b.dataset.email){emails=emails.filter(v=>v!==b.dataset.email);tags()}
      else if(b.matches('[type=submit]'))next();
      else if(b.textContent.trim()==='Back')go(Math.max(0,step-1));
      else if(all('choice').includes(b))choose(all('choice').indexOf(b));
      else if(all('step-btn').includes(b))go(all('step-btn').indexOf(b));
      else if(all('edit').includes(b))go(all('edit').indexOf(b));
      else if(b.textContent.trim()==='Start over'){workspace='';url='';customUrl=false;emails=[];plan=1;go(0)}
      return true;
    },
    keydown(e){
      if(step===1&&e.target.type==='email'&&['Enter',','].includes(e.key)&&e.target.value.trim()){e.preventDefault();addEmail();return true}
      if(step===2&&['ArrowLeft','ArrowRight','ArrowDown','ArrowUp'].includes(e.key)){e.preventDefault();choose((plan+(['ArrowLeft','ArrowUp'].includes(e.key)?2:1))%3);all('choice')[plan].focus();return true}
    }
  };
}
