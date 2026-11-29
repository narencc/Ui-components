function installDemo(root) {
  const fields = root.querySelectorAll('[data-part~="ui-fldc"]');
  for (const field of fields) {
    const count = field.querySelector('[data-part~="ui-fldc__count"]');
    const input = field.querySelector('input, textarea');
    if (count) {
      input.addEventListener('input', () => {
        count.textContent = input.value.length + '/' + input.maxLength;
        count.toggleAttribute('data-full', input.value.length === input.maxLength);
      });
    }
  }
  const budget = root.querySelector('[inputmode="decimal"]');
  const field = budget.closest('[data-part~="ui-fldc"]');
  const message = field.querySelector('[data-part~="ui-fldc__message"]');
  budget.addEventListener('input', () => {
    const text = budget.value.trim(), value = Number(text);
    let error = '';
    if (!text) error = 'Enter an amount.';
    else if (!Number.isFinite(value) || value < 0) error = 'Use a number, like 40.';
    else if (value > 100) error = 'Your plan allows up to $100 per run.';
    field.toggleAttribute('data-invalid', Boolean(error));
    if (error) budget.setAttribute('aria-invalid', 'true'); else budget.removeAttribute('aria-invalid');
    if (error) message.setAttribute('aria-live','polite'); else message.removeAttribute('aria-live');
    message.textContent = error || "In US dollars – the run stops once it's spent.";
  });
}
