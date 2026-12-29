'use strict';

// Apply the saved theme before the page is painted to avoid a flash of the wrong theme.
(() => {
  const root = document.documentElement;
  const read = () => {
    try { return localStorage.getItem('theme'); }
    catch { return null; }
  };
  if (read() === 'light') root.dataset.theme = 'light';

  const sunIcon = '<svg class="theme-icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"></circle><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"></path></svg>';
  const moonIcon = '<svg class="theme-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M20.2 15.3A8.5 8.5 0 0 1 8.7 3.8 8.7 8.7 0 1 0 20.2 15.3Z"></path></svg>';

  document.addEventListener('DOMContentLoaded', () => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'theme-toggle';

    const label = () => {
      const light = root.dataset.theme === 'light';
      button.innerHTML = light ? moonIcon : sunIcon;
      const description = light ? 'Switch to dark mode' : 'Switch to light mode';
      button.setAttribute('aria-label', description);
      button.setAttribute('aria-pressed', String(light));
      button.dataset.tooltip = description;
    };

    button.addEventListener('click', () => {
      if (root.dataset.theme === 'light') delete root.dataset.theme;
      else root.dataset.theme = 'light';

      try { localStorage.setItem('theme', root.dataset.theme || 'dark'); }
      catch { /* The selected theme remains active for this page only. */ }

      label();
      button.classList.remove('is-changing');
      // Restart the short icon animation when the user changes the theme again.
      void button.offsetWidth;
      button.classList.add('is-changing');
      window.setTimeout(() => button.classList.remove('is-changing'), 500);
    });

    label();
    const header = document.querySelector('header.brand');
    if (header) header.append(button);
    else {
      button.classList.add('floating');
      document.body.append(button);
    }
  });
})();
