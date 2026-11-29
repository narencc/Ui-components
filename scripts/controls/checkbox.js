(function(root) {
  const terms = root.querySelector('input[aria-invalid]');
  if (terms) {
    const row = terms.closest('.ui-chk');
    const message = row.querySelector('.ui-chk__error');
    terms.addEventListener('change', () => {
      row.toggleAttribute('data-invalid', !terms.checked);
      message.hidden = terms.checked;
      if (terms.checked) {
        terms.removeAttribute('aria-invalid');
        terms.removeAttribute('aria-describedby');
      } else {
        terms.setAttribute('aria-invalid', 'true');
        terms.setAttribute('aria-describedby', message.id);
      }
    });
  }
})(document.querySelector(".component-demo"));
