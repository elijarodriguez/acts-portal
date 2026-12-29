'use strict';

document.addEventListener('DOMContentLoaded', () => {
  // Give icon-only controls a consistent descriptive tooltip. Visible text labels remain the primary cue.
  document.querySelectorAll('button[aria-label], a[aria-label]').forEach(control => {
    if (!control.textContent.trim() && !control.dataset.tooltip) {
      control.dataset.tooltip = control.getAttribute('aria-label');
    }
  });

  // Viewport-aware tooltips: keep descriptions fully visible near either screen edge.
  const portalTooltip = document.createElement('div');
  portalTooltip.className = 'portal-tooltip';
  portalTooltip.id = 'portal-context-tooltip';
  portalTooltip.setAttribute('role', 'tooltip');
  portalTooltip.hidden = true;
  document.body.append(portalTooltip);
  let tooltipTarget = null;
  let tooltipFrame = 0;
  const hidePortalTooltip = () => {
    tooltipTarget?.removeAttribute('aria-describedby');
    tooltipTarget = null;
    portalTooltip.hidden = true;
  };
  const positionPortalTooltip = () => {
    if (!tooltipTarget || portalTooltip.hidden) return;
    const rect = tooltipTarget.getBoundingClientRect();
    const margin = 12;
    const gap = 9;
    const tipRect = portalTooltip.getBoundingClientRect();
    const maxLeft = Math.max(margin, window.innerWidth - tipRect.width - margin);
    const left = Math.min(maxLeft, Math.max(margin, rect.left + rect.width / 2 - tipRect.width / 2));
    const above = rect.top - tipRect.height - gap;
    const top = above >= margin ? above : Math.min(window.innerHeight - tipRect.height - margin, rect.bottom + gap);
    portalTooltip.style.left = `${left}px`;
    portalTooltip.style.top = `${Math.max(margin, top)}px`;
  };
  const showPortalTooltip = target => {
    const message = target?.dataset.tooltip?.trim();
    if (!message || window.matchMedia('(hover: none), (pointer: coarse)').matches) return;
    hidePortalTooltip();
    tooltipTarget = target;
    portalTooltip.textContent = message;
    portalTooltip.hidden = false;
    target.setAttribute('aria-describedby', portalTooltip.id);
    cancelAnimationFrame(tooltipFrame);
    tooltipFrame = requestAnimationFrame(positionPortalTooltip);
  };
  document.addEventListener('mouseover', event => {
    const target = event.target.closest('[data-tooltip]');
    if (target && !target.contains(event.relatedTarget)) showPortalTooltip(target);
  });
  document.addEventListener('mouseout', event => {
    if (tooltipTarget && event.target.closest('[data-tooltip]') === tooltipTarget && !tooltipTarget.contains(event.relatedTarget)) hidePortalTooltip();
  });
  document.addEventListener('focusin', event => {
    const target = event.target.closest('[data-tooltip]');
    if (target) showPortalTooltip(target);
  });
  document.addEventListener('focusout', event => {
    if (tooltipTarget && event.target === tooltipTarget) hidePortalTooltip();
  });
  window.addEventListener('resize', positionPortalTooltip, { passive: true });
  window.addEventListener('scroll', positionPortalTooltip, { passive: true, capture: true });

  const inviteLink = document.querySelector('[data-invite-link]');
  const inviteStatus = document.querySelector('[data-invite-status]');
  const copyInvite = document.querySelector('[data-copy-invite]');
  const shareInvite = document.querySelector('[data-share-invite]');
  if (inviteLink && copyInvite) copyInvite.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(inviteLink.dataset.inviteLink);
      if (inviteStatus) inviteStatus.textContent = 'Link copied.';
    } catch { if (inviteStatus) inviteStatus.textContent = 'Copy failed. Select the link and copy it.'; }
  });
  if (shareInvite) {
    if (!navigator.share) shareInvite.hidden = true;
    else shareInvite.addEventListener('click', async () => {
      try { await navigator.share({ title: 'Member invitation', text: 'Use this link to join the group.', url: inviteLink.dataset.inviteLink }); }
      catch (error) { if (error.name !== 'AbortError' && inviteStatus) inviteStatus.textContent = 'Sharing was not completed.'; }
    });
  }

  document.querySelectorAll('.password-field input[type="password"]').forEach(input => {
    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'password-toggle';
    const eyeOpen = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6Z"></path><circle cx="12" cy="12" r="2.5"></circle></svg>';
    const eyeClosed = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m3 3 18 18"></path><path d="M10.6 6.2A10.7 10.7 0 0 1 12 6c6 0 9.5 6 9.5 6a17 17 0 0 1-3.1 3.6M6.2 6.3C3.8 8 2.5 12 2.5 12s3.5 6 9.5 6a10 10 0 0 0 3-.5"></path><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"></path></svg>';
    toggle.innerHTML = eyeOpen;
    toggle.title = 'Show password';
    toggle.setAttribute('aria-label', 'Show password');
    toggle.dataset.tooltip = 'Show password';
    toggle.addEventListener('click', () => {
      const visible = input.type === 'text';
      input.type = visible ? 'password' : 'text';
      toggle.setAttribute('aria-label', visible ? 'Show password' : 'Hide password');
      toggle.dataset.tooltip = visible ? 'Show password' : 'Hide password';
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
      list.querySelectorAll('.attendance-member, .searchable').forEach(card => {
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

  const serviceLabels = { SCHEDULED: 'Scheduled', COMPLETED: 'Completed', CANCELLED: 'Cancelled' };
  document.querySelectorAll('.status-badge').forEach(badge => {
    const label = serviceLabels[badge.textContent.trim()];
    if (label) badge.textContent = label;
  });

  const confirmDialog = document.createElement('dialog');
  confirmDialog.className = 'confirm-dialog';
  confirmDialog.innerHTML = '<div class="confirm-dialog-card"><span class="t">PLEASE CONFIRM</span><h2>Are you sure?</h2><p>This action cannot be easily undone.</p><div class="confirm-dialog-actions"><button type="button" class="ghost" data-confirm-cancel>Cancel</button><button type="button" class="danger" data-confirm-continue>Continue</button></div></div>';
  document.body.append(confirmDialog);
  let pendingForm;
  confirmDialog.querySelector('[data-confirm-cancel]').addEventListener('click', () => confirmDialog.close());
  confirmDialog.querySelector('[data-confirm-continue]').addEventListener('click', () => { const form = pendingForm; form.dataset.confirmed = 'true'; confirmDialog.close(); form.requestSubmit(); pendingForm = null; });

  document.querySelectorAll('form[method="post"]').forEach(form => {
    form.addEventListener('submit', event => {
      const button = form.querySelector('button[type="submit"], button:not([type])');
      if (button?.classList.contains('danger') && form.dataset.confirmed !== 'true') {
        event.preventDefault();
        pendingForm = form;
        confirmDialog.showModal();
        confirmDialog.querySelector('[data-confirm-cancel]').focus();
        return;
      }
      delete form.dataset.confirmed;
      if (!form.checkValidity()) return;
      if (!button || button.disabled) return;
      button.dataset.originalLabel = button.textContent;
      button.disabled = true;
      button.classList.add('is-loading');
      button.setAttribute('aria-busy', 'true');
      button.textContent = 'Working…';
    });
  });

  document.querySelectorAll('.qr-card').forEach(card => {
    const image = card.querySelector('img.qr');
    if (!image) return;
    const link = document.createElement('a');
    link.className = 'btn qr-save';
    link.href = image.src;
    link.download = 'qr-code.png';
    link.textContent = 'Save image';
    card.append(link);
  });
});

document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('[data-option-search]').forEach(search => {
    const select = document.querySelector(search.dataset.optionSearch);
    if (!select) return;
    const original = [...select.children].map(node => node.cloneNode(true));
    search.addEventListener('input', () => {
      const query = search.value.trim().toLowerCase();
      select.replaceChildren(...original.map(node => {
        const copy = node.cloneNode(true);
        if (copy.tagName === 'OPTGROUP') [...copy.children].forEach(option => { if (!option.textContent.toLowerCase().includes(query)) option.remove(); });
        return copy;
      }).filter(node => node.tagName !== 'OPTGROUP' || node.children.length));
      select.selectedIndex = 0;
    });
  });
});

// A progress bar, then a spinner card, show that the next page is on its way.
(() => {
  const bar = document.createElement('div');
  bar.className = 'page-loading';
  bar.setAttribute('role', 'status');
  bar.hidden = true;
  const card = document.createElement('div');
  card.className = 'loading-card';
  const spinner = document.createElement('i');
  spinner.setAttribute('aria-hidden', 'true');
  const text = document.createElement('span');
  text.textContent = 'Loading…';
  const slow = document.createElement('small');
  card.append(spinner, text, slow);
  bar.append(card);
  let timer, slowTimer;
  const show = () => {
    clearTimeout(timer);
    clearTimeout(slowTimer);
    slow.textContent = '';
    slowTimer = setTimeout(() => { slow.textContent = 'Still working. Please wait.'; }, 6000);
    // Fast pages change before this fires, so the bar does not flash.
    timer = setTimeout(() => { if (!bar.isConnected) document.body.append(bar); bar.hidden = false; }, 250);
  };
  const hide = () => { clearTimeout(timer); clearTimeout(slowTimer); bar.hidden = true; };
  window.addEventListener('pageshow', hide);
  document.addEventListener('click', event => {
    const link = event.target.closest('a[href]');
    if (!link || event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || link.target === '_blank' || link.hasAttribute('download')) return;
    const url = new URL(link.href, location.href);
    // File downloads stay on the same page, so no bar for them.
    if (url.origin !== location.origin || url.pathname === '/certificate' || url.pathname === '/course/download' || (url.hash && url.pathname === location.pathname && url.search === location.search)) return;
    show();
  });
  document.addEventListener('submit', event => { if (!event.defaultPrevented) show(); });
})();
