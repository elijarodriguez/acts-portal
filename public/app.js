'use strict';

document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('.password-field input[type="password"]').forEach(input => {
    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'password-toggle';
    const eyeOpen = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6Z"></path><circle cx="12" cy="12" r="2.5"></circle></svg>';
    const eyeClosed = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m3 3 18 18"></path><path d="M10.6 6.2A10.7 10.7 0 0 1 12 6c6 0 9.5 6 9.5 6a17 17 0 0 1-3.1 3.6M6.2 6.3C3.8 8 2.5 12 2.5 12s3.5 6 9.5 6a10 10 0 0 0 3-.5"></path><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"></path></svg>';
    toggle.innerHTML = eyeOpen;
    toggle.title = 'Show password';
    toggle.setAttribute('aria-label', 'Show password');
    toggle.addEventListener('click', () => {
      const visible = input.type === 'text';
      input.type = visible ? 'password' : 'text';
      toggle.setAttribute('aria-label', visible ? 'Show password' : 'Hide password');
      toggle.title = visible ? 'Show password' : 'Hide password';
      toggle.innerHTML = visible ? eyeOpen : eyeClosed;
      toggle.classList.toggle('visible', !visible);
    });
    input.parentElement.append(toggle);
  });
});

document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('a[href^="/admin/attendance?service="]').forEach(link => {
    if (!link.hash) link.hash = 'attendance-dashboard';
  });
  if (location.hash === '#attendance-dashboard') {
    document.querySelector('.attendance-summary')?.scrollIntoView({ block: 'start' });
  }

  document.querySelectorAll('[data-member-search]').forEach(search => {
    const list = document.querySelector(search.dataset.memberSearch);
    if (!list) return;
    search.addEventListener('input', () => {
      const query = search.value.trim().toLowerCase();
      list.querySelectorAll('.attendance-member').forEach(card => {
        card.hidden = query && !card.textContent.toLowerCase().includes(query);
      });
    });
  });

  document.querySelectorAll('[data-expires]').forEach(clock => {
    const expires = Date.parse(clock.dataset.expires);
    if (Number.isNaN(expires)) return;
    const update = () => {
      const remaining = Math.max(0, expires - Date.now());
      const minutes = Math.floor(remaining / 60000);
      const seconds = Math.floor((remaining % 60000) / 1000).toString().padStart(2, '0');
      clock.textContent = remaining ? `Expires in ${minutes}:${seconds}` : 'Expired';
      clock.classList.toggle('expired', !remaining);
    };
    update();
    window.setInterval(update, 1000);
  });

  document.querySelectorAll('form[method="post"]').forEach(form => {
    form.addEventListener('submit', event => {
      const button = form.querySelector('button[type="submit"], button:not([type])');
      if (button?.classList.contains('danger') && !window.confirm('This action cannot be easily undone. Continue?')) {
        event.preventDefault();
        return;
      }
      if (!form.checkValidity()) return;
      if (!button || button.disabled) return;
      button.dataset.originalLabel = button.textContent;
      button.disabled = true;
      button.classList.add('is-loading');
      button.setAttribute('aria-busy', 'true');
      button.textContent = 'Working…';
    });
  });
});
