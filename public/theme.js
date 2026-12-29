'use strict';

// Apply the saved theme before the page is painted, then provide an accessible toggle.
(() => {
  const root = document.documentElement;
  const read = () => { try { return localStorage.getItem('theme'); } catch { return null; } };
  if (read() === 'light') root.dataset.theme = 'light';

  document.addEventListener('DOMContentLoaded', () => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'theme-toggle';
    button.innerHTML = '<svg class="theme-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="4"></circle><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"></path></svg>';

    const label = () => {
      const light = root.dataset.theme === 'light';
      button.innerHTML = light
        ? '<svg class="theme-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M20.5 15.2A8.5 8.5 0 0 1 8.8 3.5 8.5 8.5 0 1 0 20.5 15.2Z"></path></svg>'
        : '<svg class="theme-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="4"></circle><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"></path></svg>';
      button.title = light ? 'Switch to dark mode' : 'Switch to light mode';
      button.dataset.tooltip = light ? 'Switch to dark mode for a darker, low-light appearance.' : 'Switch to light mode for a brighter appearance.';
      button.setAttribute('aria-label', light ? 'Switch to dark mode' : 'Switch to light mode');
    };

    button.addEventListener('click', () => {
      if (root.dataset.theme === 'light') delete root.dataset.theme;
      else root.dataset.theme = 'light';
      try { localStorage.setItem('theme', root.dataset.theme || 'dark'); } catch { /* Theme remains active for this page. */ }
      button.classList.remove('is-changing');
      void button.offsetWidth;
      button.classList.add('is-changing');
      label();
    });

    label();
    const header = document.querySelector('header.brand');
    if (header) header.append(button);
    else { button.classList.add('floating'); document.body.append(button); }
  });
})();
