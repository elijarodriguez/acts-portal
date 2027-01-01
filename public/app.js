'use strict';

document.addEventListener('DOMContentLoaded', () => {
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

  document.querySelectorAll('input[type="password"]').forEach(input => {
    // Every password box gets the eye button, wrapping the input where the page did not.
    if (!input.parentElement.classList.contains('password-field')) {
      const field = document.createElement('span');
      field.className = 'password-field';
      input.before(field);
      field.append(input);
    }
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


// Contextual help: hover/focus on desktop, a dedicated help affordance on touch.
document.addEventListener('DOMContentLoaded', () => {
  const helpByLabel = {
    'create': 'Create this item and save it to your group.',
    'create invitation link': 'Create a private invitation link for a new member.',
    'create account': 'Submit your registration to request membership.',
    'sign in': 'Sign in securely to your member account.',
    'approve': 'Approve this member request for your group.',
    'reject': 'Reject this member request.',
    'remove member': 'Remove this member from your group.',
    'remove admin': 'Remove this administrator role.',
    'promote to group admin': 'Give this approved member group administrator permissions.',
    'post': 'Publish this announcement for your group.',
    'send link': 'Send the invitation or reset link.',
    'save session': 'Save the course session changes.',
    'save password': 'Update your account password.',
    'change password': 'Open the password change form.',
    'confirm check in': 'Confirm your attendance for this service.',
    'finish to download': 'Complete this step and download the available course material.',
    'mark as finished': 'Record this course session as completed.',
    'filter': 'Apply the selected filters to the list.',
    'share': 'Share this item using an app on your device.',
    'save': 'Save your changes.',
    'update': 'Save the updated information.',
    'edit': 'Open this item so you can make changes.',
    'delete': 'Permanently remove this item. You may not be able to undo this.',
    'view': 'Open the details for this item.',
    'generate code': 'Create a check-in QR code for this service.',
    'mark present': 'Record this member as present for the selected service.',
    'mark absent': 'Record this member as absent for the selected service.',
    'log out': 'Sign out of your account.',
    'continue': 'Continue to the next step.',
    'submit': 'Send this form for processing.',
    'cancel': 'Discard this action and return without saving.',
    'back': 'Return to the previous page.',
    'read more': 'Open the full announcement.',
    'read all updates': 'View all announcements for your group.',
    'see all group updates': 'Open the complete list of group announcements.',
    'copy link': 'Copy this link so you can share it.',
    'share link': 'Share this link using an app on your device.',
    'save image': 'Download this QR code image to your device.',
    'check in': 'Open attendance check-in for your group.',
    'review your course': 'Review the course sessions you have completed.'
  };

  const actionIcons = {
    'create': '<path d="M12 5v14M5 12h14"></path>',
    'create invitation link': '<path d="M12 5v14M5 12h14"></path>',
    'create account': '<path d="M12 5v14M5 12h14"></path>',
    'save': '<path d="m5 12 4 4L19 6"></path>',
    'save session': '<path d="m5 12 4 4L19 6"></path>',
    'save password': '<path d="m5 12 4 4L19 6"></path>',
    'update': '<path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z"></path>',
    'edit': '<path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z"></path>',
    'delete': '<path d="M3 6h18M8 6V4h8v2m3 0-1 14H6L5 6m4 4v6m6-6v6"></path>',
    'remove member': '<path d="M3 6h18M8 6V4h8v2m3 0-1 14H6L5 6"></path>',
    'remove admin': '<path d="M3 6h18M8 6V4h8v2m3 0-1 14H6L5 6"></path>',
    'view': '<path d="M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6Z"></path><circle cx="12" cy="12" r="2.5"></circle>',
    'generate code': '<path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 18h2v2h-2z"></path>',
    'mark present': '<path d="m5 12 4 4L19 6"></path>',
    'mark as finished': '<path d="m5 12 4 4L19 6"></path>',
    'approve': '<path d="m5 12 4 4L19 6"></path>',
    'confirm check in': '<path d="m5 12 4 4L19 6"></path>',
    'mark absent': '<path d="m6 6 12 12M18 6 6 18"></path>',
    'reject': '<path d="m6 6 12 12M18 6 6 18"></path>',
    'log out': '<path d="M10 17l5-5-5-5M15 12H3M21 3v18"></path>',
    'sign in': '<path d="M10 17l5-5-5-5M15 12H3M21 3v18"></path>',
    'continue': '<path d="M5 12h14m-6-6 6 6-6 6"></path>',
    'submit': '<path d="m22 2-7 20-4-9-9-4Z M22 2 11 13"></path>',
    'post': '<path d="m22 2-7 20-4-9-9-4Z M22 2 11 13"></path>',
    'send link': '<path d="m22 2-7 20-4-9-9-4Z M22 2 11 13"></path>',
    'share': '<circle cx="18" cy="5" r="3"></circle><circle cx="6" cy="12" r="3"></circle><circle cx="18" cy="19" r="3"></circle><path d="m8.7 10.7 6.6-4.4m-6.6 7 6.6 4.4"></path>',
    'cancel': '<path d="m6 6 12 12M18 6 6 18"></path>',
    'back': '<path d="m15 18-6-6 6-6M9 12h12"></path>',
    'read more': '<path d="M5 12h14m-6-6 6 6-6 6"></path>',
    'read all updates': '<path d="M5 12h14m-6-6 6 6-6 6"></path>',
    'see all group updates': '<path d="M5 12h14m-6-6 6 6-6 6"></path>',
    'filter': '<path d="M4 6h16M7 12h10m-7 6h4"></path>'
  };

  document.querySelectorAll('button, a.btn, .tabs a, .tabs strong').forEach(el => {
    const label = (el.getAttribute('aria-label') || el.textContent || '').replace(/\s+/g, ' ').trim().toLowerCase();
    if (!el.dataset.tooltip && helpByLabel[label]) el.dataset.tooltip = helpByLabel[label];
    if (actionIcons[label] && !el.querySelector('svg')) {
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('viewBox', '0 0 24 24');
      svg.setAttribute('class', 'action-icon');
      svg.setAttribute('aria-hidden', 'true');
      svg.innerHTML = actionIcons[label];
      el.insertBefore(svg, el.firstChild);
    }
  });

  // Desktop-only contextual help: descriptions appear on mouse hover.
  // Touch devices intentionally do not receive extra help buttons or click popovers.
  const targets = [...document.querySelectorAll('[data-tooltip]')];
  if (!targets.length) return;

  const bubble = document.createElement('div');
  bubble.className = 'app-tooltip';
  bubble.id = 'app-context-tooltip';
  bubble.setAttribute('role', 'tooltip');
  bubble.hidden = true;
  document.body.append(bubble);

  let activeTarget = null;
  let hideTimer = 0;

  const place = target => {
    if (!target || bubble.hidden) return;
    const rect = target.getBoundingClientRect();
    const margin = 12;
    const width = Math.max(180, Math.min(280, window.innerWidth - margin * 2));
    bubble.style.width = `${width}px`;
    bubble.style.maxWidth = `calc(100vw - ${margin * 2}px)`;
    const box = bubble.getBoundingClientRect();
    const centered = rect.left + rect.width / 2 - box.width / 2;
    const left = Math.max(margin, Math.min(centered, window.innerWidth - box.width - margin));
    const roomAbove = rect.top - margin;
    const roomBelow = window.innerHeight - rect.bottom - margin;
    const placeAbove = roomAbove >= box.height + 10 || roomAbove >= roomBelow;
    const top = placeAbove
      ? Math.max(margin, rect.top - box.height - 10)
      : Math.min(window.innerHeight - box.height - margin, rect.bottom + 10);
    bubble.style.left = `${left}px`;
    bubble.style.top = `${top}px`;
    bubble.dataset.placement = placeAbove ? 'top' : 'bottom';
  };

  const show = target => {
    const message = target?.dataset.tooltip?.trim();
    if (!message || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    clearTimeout(hideTimer);
    activeTarget = target;
    bubble.textContent = message;
    bubble.hidden = false;
    target.setAttribute('aria-describedby', bubble.id);
    requestAnimationFrame(() => {
      if (activeTarget === target) {
        bubble.classList.add('is-visible');
        place(target);
      }
    });
  };

  const hide = (immediate = false) => {
    clearTimeout(hideTimer);
    const close = () => {
      bubble.classList.remove('is-visible');
      bubble.hidden = true;
      if (activeTarget?.getAttribute('aria-describedby') === bubble.id) activeTarget.removeAttribute('aria-describedby');
      activeTarget = null;
    };
    if (immediate) close(); else hideTimer = window.setTimeout(close, 110);
  };

  targets.forEach(target => {
    target.addEventListener('pointerenter', event => {
      if (event.pointerType === 'mouse') show(target);
    });
    target.addEventListener('pointerleave', event => {
      if (event.pointerType === 'mouse') hide();
    });
  });

  window.addEventListener('resize', () => { if (activeTarget) place(activeTarget); });
  window.addEventListener('scroll', () => { if (activeTarget) place(activeTarget); }, true);

});

// Member QR scanner: uses the browser's native BarcodeDetector where available.
document.addEventListener('DOMContentLoaded', () => {
  const startButton = document.querySelector('[data-qr-start]');
  const stopButton = document.querySelector('[data-qr-stop]');
  const frame = document.querySelector('[data-qr-scanner]');
  const video = document.querySelector('[data-qr-video]');
  const status = document.querySelector('[data-qr-status]');
  const fileInput = document.querySelector('[data-qr-file]');
  if (!startButton || !frame || !video || !status) return;

  let stream = null;
  let detector = null;
  let scanning = false;
  let animationFrame = 0;
  const setStatus = message => { status.textContent = message; };
  const stop = () => {
    scanning = false;
    cancelAnimationFrame(animationFrame);
    if (stream) stream.getTracks().forEach(track => track.stop());
    stream = null;
    video.srcObject = null;
    frame.hidden = true;
    startButton.hidden = false;
    if (stopButton) stopButton.hidden = true;
  };
  const openCode = raw => {
    let url;
    try { url = new URL(raw); } catch { setStatus('That QR code is not a valid attendance link.'); return; }
    const service = url.searchParams.get('service') || '';
    const token = url.searchParams.get('token') || '';
    if (url.pathname !== '/check-in' || !/^\d+$/.test(service) || !/^[a-f0-9]{64}$/i.test(token)) {
      setStatus('This is not a valid A.C.T.S. attendance QR code. Please scan the code displayed by your group admin.');
      return;
    }
    // The admin QR may use PUBLIC_URL (a canonical Render hostname) while the
    // member opened the app through a custom domain. Keep navigation on the
    // currently-open app host, using only the validated service and token.
    stop();
    location.assign(`/check-in?service=${encodeURIComponent(service)}&token=${encodeURIComponent(token)}`);
  };
  const scanFrame = async () => {
    if (!scanning || !detector || video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) { if (scanning) animationFrame = requestAnimationFrame(scanFrame); return; }
    try {
      const results = await detector.detect(video);
      if (results.length) { openCode(results[0].rawValue); return; }
    } catch { /* Camera frames can occasionally be unavailable while autofocus adjusts. */ }
    if (scanning) animationFrame = requestAnimationFrame(scanFrame);
  };
  startButton.addEventListener('click', async () => {
    if (!('BarcodeDetector' in window)) {
      setStatus('Live QR scanning is not supported by this browser. Use your phone camera app to scan the displayed code and open its link.');
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      setStatus('Camera access is unavailable. Open this page in Chrome over HTTPS or use your phone camera app instead.');
      return;
    }
    try {
      detector = new BarcodeDetector({ formats: ['qr_code'] });
      stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' } } });
      video.srcObject = stream;
      frame.hidden = false;
      startButton.hidden = true;
      if (stopButton) stopButton.hidden = false;
      await video.play();
      scanning = true;
      setStatus('Point your camera at the QR code. Hold your phone steady.');
      scanFrame();
    } catch (error) {
      stop();
      setStatus(error.name === 'NotAllowedError' ? 'Camera permission was denied. Allow camera access in your browser settings, or use your phone camera app.' : 'Could not open the camera. Check that no other app is using it, then try again.');
    }
  });
  stopButton?.addEventListener('click', () => { stop(); setStatus('Camera stopped. You can open it again whenever you are ready.'); });
  fileInput?.addEventListener('change', async () => {
    const file = fileInput.files?.[0];
    if (!file) return;
    if (!('BarcodeDetector' in window)) { setStatus('Image-based scanning is not supported here. Use your phone camera app to scan the QR code.'); return; }
    try {
      const image = await createImageBitmap(file);
      const imageDetector = new BarcodeDetector({ formats: ['qr_code'] });
      const results = await imageDetector.detect(image);
      image.close();
      if (results.length) openCode(results[0].rawValue);
      else setStatus('No QR code was found in that image. Try a clearer photo of the displayed code.');
    } catch { setStatus('Could not read that image. Try scanning with your camera instead.'); }
    fileInput.value = '';
  });
  window.addEventListener('pagehide', stop);
});

// The invitation card names whichever group is chosen.
document.addEventListener('DOMContentLoaded', () => {
  const label = document.querySelector('[data-invite-group]');
  const select = document.querySelector('.builder select[name="group_id"]');
  if (!label || !select) return;
  const update = () => { label.textContent = `For ${select.options[select.selectedIndex].text}`; };
  select.addEventListener('change', update);
  window.addEventListener('pageshow', update);
  update();
});
