  // Reveal the feedback form during the idle demonstration. Input takes over immediately.
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const feedback = settings.actions.find(action => action.label === 'Bad response');
    if (feedback) {
      setTimeout(() => { if (running) show(feedback.view); }, 1700);
      setTimeout(() => { if (running && state === feedback.view) show('base'); }, 4800);
    }
  }
