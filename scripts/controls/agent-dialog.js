  const part = name => '[data-part~="' + name + '"]';
  const rows = () => [...stage.querySelectorAll(part('dlg-demo__row'))];
  const nameOf = row => row.querySelector(part('dlg-demo__name'));
  let owner;
  function finish(dialog) {
    dialog.close();
    dialog.remove();
    if (owner?.isConnected) owner.focus({preventScroll:true});
  }
  function showDialog(button) {
    const row = button.closest(part('dlg-demo__row'));
    const index = Number(row.dataset.example);
    const source = document.getElementById((compact.matches ? 'mobile' : 'base') + '-' + theme);
    const dialog = source.content.querySelector('dialog').cloneNode(true);
    const name = nameOf(row).textContent;
    const [cancel, confirm] = dialog.querySelector(part('ui-dlgc__foot')).querySelectorAll('button');
    if (button.hasAttribute('aria-label')) {
      dialog.setAttribute('role','alertdialog');
      dialog.querySelector(part('ui-dlgc__title')).textContent = 'Delete ' + name + '?';
      dialog.querySelector(part('ui-dlgc__desc')).textContent = 'It stops running, and its ' + (index ? 212 : 14) + " past runs are deleted with it. This can't be undone.";
      dialog.querySelector(part('ui-dlgc__body')).remove();
      dialog.querySelector(part('ui-dlgc__panel')).dataset.alert = 'true';
      cancel.querySelector(part('ui-buttonc__label')).textContent = 'Keep it';
      confirm.querySelector(part('ui-buttonc__label')).textContent = 'Delete agent';
    } else {
      dialog.querySelector('input').value = name;
      const sample = document.getElementById((index ? 'active0' : 'base') + '-' + theme);
      dialog.querySelector('textarea').value = row.dataset.instructions ?? sample.content.querySelector('textarea').value;
    }
    owner = button;
    dialog.removeAttribute('open');
    dialog.removeAttribute('data-contained');
    row.closest('section').append(dialog);
    dialog.showModal();
  }
  function save(dialog) {
    const row = owner?.closest(part('dlg-demo__row')) || rows()[0];
    if (dialog.getAttribute('role') === 'alertdialog') {
      row.remove();
      stage.querySelector(part('dlg-demo__count')).textContent = rows().length;
    } else {
      const name = dialog.querySelector('input').value.trim();
      if (!name) { dialog.querySelector('input').focus(); return; }
      nameOf(row).textContent = name;
      row.querySelector('[aria-label^=Delete]').setAttribute('aria-label','Delete ' + name);
      row.dataset.instructions = dialog.querySelector('textarea').value;
    }
    finish(dialog);
  }
  function install() {
    rows().forEach((row,index) => row.dataset.example = index);
    owner = rows()[0]?.querySelector('button');
  }
  new MutationObserver(install).observe(stage,{childList:true});
  install();
  stage.addEventListener('click', event => {
    const dialog = event.target.closest('dialog'), button = event.target.closest('button');
    if (dialog) {
      if (event.target === dialog || button?.matches(part('ui-dlgc__close'))) finish(dialog);
      else if (button?.closest(part('ui-dlgc__foot'))) {
        if (button === button.parentElement.lastElementChild) save(dialog); else finish(dialog);
      }
    } else if (button?.closest(part('dlg-demo__row'))) showDialog(button);
  });
  stage.addEventListener('submit', event => {
    const dialog = event.target.closest('dialog'); if (dialog) { event.preventDefault(); save(dialog); }
  });
  stage.addEventListener('cancel',event => { event.preventDefault(); finish(event.target); },true);
  stage.addEventListener('keydown',event=>{
    const dialog=stage.querySelector('dialog[data-contained]');
    if(event.key==='Escape' && dialog){event.preventDefault();finish(dialog);}
  });
