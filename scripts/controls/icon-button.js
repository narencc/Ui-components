function installDemo(root) {
  let timer;
  root.addEventListener('click',async e=>{
    const b=e.target.closest('button');if(!b)return;
    if(b.hasAttribute('aria-pressed')){
      const on=b.getAttribute('aria-pressed')==='false';b.setAttribute('aria-pressed',String(on));b.toggleAttribute('data-active',on);
    }else if(b.ariaLabel==='Copy'){
      const answer=root.querySelector('p');if(!answer)return;
      try{await navigator.clipboard.writeText(answer.innerText)}catch{return}
      b.ariaLabel='Copied';b.title='Copied';clearTimeout(timer);timer=setTimeout(()=>{b.ariaLabel='Copy';b.title='Copy'},1600);
    }
  });
  return ()=>clearTimeout(timer);
}
