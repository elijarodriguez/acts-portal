'use strict';

// Loaded in <head>, so the chosen theme applies before the page is drawn.
(() => {
  const root = document.documentElement;
  const read = () => { try { return localStorage.getItem('theme'); } catch { return null; } };
  if (read() === 'light') root.dataset.theme = 'light';

  document.addEventListener('DOMContentLoaded', () => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'theme-toggle';
    const label = () => {
      const light = root.dataset.theme === 'light';
      button.textContent = light ? '☾ Dark' : '☀ Light';
      button.setAttribute('aria-label', light ? 'Switch to dark mode' : 'Switch to light mode');
    };
    button.addEventListener('click', () => {
      if (root.dataset.theme === 'light') delete root.dataset.theme; else root.dataset.theme = 'light';
      try { localStorage.setItem('theme', root.dataset.theme || 'dark'); } catch { /* the choice lasts for this page only */ }
      label();
    });
    label();
    const bar = document.querySelector('.bar');
    if (bar) bar.insertBefore(button, bar.querySelector('form'));
    else { button.classList.add('floating'); document.body.append(button); }
  });
})();
