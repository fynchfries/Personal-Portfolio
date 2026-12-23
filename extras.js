'use strict';

(() => {
  const dialogs = [...document.querySelectorAll('.extras-dialog')];
  const triggers = [...document.querySelectorAll('[data-extra-target]')];
  let previousOverflow = '', scrollLocked = false;

  function openExtra(dialog) {
    if (dialog.open) return;
    if (!scrollLocked) previousOverflow = document.documentElement.style.overflow;
    scrollLocked = true;
    for (const other of dialogs) if (other.open) other.close();
    dialog.showModal();
    document.documentElement.style.overflow = 'hidden';
    dialog.dispatchEvent(new Event('extras:open'));
    dialog.querySelector('[autofocus]')?.focus();
  }

  function requestClose(dialog) {
    if (dialog.dispatchEvent(new Event('extras:request-close', {cancelable:true}))) dialog.close();
  }

  for (const trigger of triggers) {
    trigger.addEventListener('click', () => {
      trigger.focus();
      openExtra(document.getElementById(trigger.dataset.extraTarget));
    });
  }
  for (const dialog of dialogs) {
    dialog.querySelectorAll('[data-extra-close]').forEach(button => button.addEventListener('click', () => requestClose(dialog)));
    dialog.addEventListener('click', event => { if (event.target === dialog) requestClose(dialog); });
    dialog.addEventListener('close', () => {
      if (!dialogs.some(item => item.open) && scrollLocked) {
        document.documentElement.style.overflow = previousOverflow;
        scrollLocked = false;
      }
    });
  }
  document.addEventListener('keydown', event => {
    if (!(event.metaKey || event.altKey) || event.ctrlKey || event.shiftKey) return;
    const trigger = triggers.find(item => item.dataset.extraKey === event.key.toLowerCase());
    if (!trigger) return;
    event.preventDefault();
    const dialog = document.getElementById(trigger.dataset.extraTarget);
    dialog.open ? requestClose(dialog) : openExtra(dialog);
  });
  const mac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
  document.querySelectorAll('[data-extra-mod]').forEach(label => { label.textContent = mac ? '⌘' : 'Alt'; });

  const ask = document.getElementById('ask-dialog');
  const form = document.getElementById('ask-form');
  const input = document.getElementById('ask-input');
  const typed = document.getElementById('ask-text');
  const title = document.getElementById('ask-title');
  const heading = title.parentElement;
  const bubble = document.getElementById('ask-bubble');
  const loader = document.getElementById('ask-loader');
  const search = document.getElementById('ask-search');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let sequence = null;

  function resetAsk() {
    sequence?.abort();
    sequence = null;
    input.value = typed.textContent = bubble.textContent = '';
    input.readOnly = false;
    form.hidden = false;
    bubble.hidden = search.hidden = loader.hidden = true;
    search.removeAttribute('href');
    title.textContent = 'what do you want to ask?';
    title.classList.remove('is-small', 'is-changing');
    heading.classList.remove('is-loading', 'is-leaving');
    bubble.classList.remove('is-leaving');
  }

  function wait(milliseconds, signal) {
    if (signal.aborted) return Promise.resolve(false);
    return new Promise(resolve => {
      const cancel = () => { clearTimeout(timer); resolve(false); };
      const timer = setTimeout(() => { signal.removeEventListener('abort', cancel); resolve(true); }, milliseconds);
      signal.addEventListener('abort', cancel, {once:true});
    });
  }

  async function lookupIP(signal) {
    for (const url of ['https://ipapi.co/json/', 'https://api.ipify.org/?format=json']) {
      if (signal.aborted || !ask.open) return null;
      const request = new AbortController();
      const cancel = () => request.abort();
      signal.addEventListener('abort', cancel, {once:true});
      const timeout = setTimeout(cancel, 5000);
      try {
        const response = await fetch(url, {
          signal: request.signal, credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store'
        });
        if (!response.ok) continue;
        const data = await response.json();
        if (!data || data.error || typeof data.ip !== 'string' || data.ip.length > 45 || !/^[\da-f.:]+$/i.test(data.ip) || !/[.:]/.test(data.ip)) continue;
        const text = key => typeof data[key] === 'string' ? data[key].slice(0, 120) : '';
        return {ip:data.ip, location:[text('city'),text('region'),text('country_name')].filter(Boolean).join(', '), network:text('org')};
      } catch { /* Preserve the IP-only reveal when the geolocation service is unavailable. */ }
      finally { clearTimeout(timeout); signal.removeEventListener('abort', cancel); }
    }
    return null;
  }

  input.addEventListener('input', () => { typed.textContent = input.value; });
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const question = input.value.trim();
    if (!question || input.readOnly) return;
    sequence = new AbortController();
    const {signal} = sequence;
    input.readOnly = true;
    form.hidden = true;
    bubble.textContent = question;
    bubble.hidden = false;
    ask.querySelector('[data-extra-close]').focus();
    const ip = lookupIP(signal);
    const step = async (message, loading = false) => {
      if (signal.aborted || !ask.open) return false;
      const animate = !reducedMotion.matches;
      if (animate) {
        title.classList.add('is-changing');
        if (!await wait(250, signal) || !ask.open) return false;
      }
      title.classList.add('is-small');
      title.textContent = message;
      loader.hidden = !loading;
      heading.classList.toggle('is-loading', loading);
      title.classList.remove('is-changing');
      if (animate && !await wait(300, signal)) return false;
      return wait(3000, signal);
    };
    if (!await step('thinking...', true)) return;
    if (!await step('analyzing...', true)) return;
    if (!reducedMotion.matches) {
      bubble.classList.add('is-leaving');
      heading.classList.add('is-leaving');
      if (!await wait(600, signal) || !ask.open) return;
    }
    bubble.hidden = loader.hidden = true;
    bubble.classList.remove('is-leaving');
    heading.classList.remove('is-loading', 'is-leaving');
    title.textContent = '';
    if (!await step('before i answer')) return;
    const info = await ip;
    const facts = info ? [`your public ip address is ${info.ip}`] : ['public ip lookup is unavailable right now.'];
    if (info?.location) facts.push(`your approximate location is ${info.location}`);
    if (info?.network) facts.push(`your connection is provided by ${info.network}`);
    const ua = navigator.userAgent;
    const browser = /Edg\//.test(ua) ? 'Edge' : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'a web browser';
    const device = navigator.userAgentData?.platform || navigator.platform || 'this device';
    facts.push(`you are using ${browser} on ${device}, with ${navigator.language} as your browser language`);
    facts.push(`your viewport is ${innerWidth} × ${innerHeight} and your timezone is ${Intl.DateTimeFormat().resolvedOptions().timeZone || 'not reported'}`);
    if (navigator.hardwareConcurrency) facts.push(`your browser reports ${navigator.hardwareConcurrency} logical processor cores`);
    facts.push('no private files or gps were accessed. ip-based locations are approximate, not your exact address.');
    facts.push('a small reminder to be mindful of what you share and who you trust online.');
    for (const fact of facts) if (!await step(fact)) return;
    if (!await step('as for your question...')) return;
    if (!await step('i’ll leave that one to your search engine :)')) return;
    if (signal.aborted || !ask.open) return;
    const url = new URL('https://www.google.com/search');
    url.searchParams.set('q', question);
    search.href = url.href;
    search.hidden = false;
    window.open(url.href, '_blank', 'noopener,noreferrer');
  });
  ask.addEventListener('extras:open', resetAsk);
  ask.addEventListener('close', () => { if (!ask.open) resetAsk(); });

  const deepLinks = {'#ask-theo':'ask-dialog', '#typing-test':'typing-dialog', '#cat-run':'cat-game'};
  function openDeepLink() {
    const dialog = document.getElementById(deepLinks[location.hash]);
    if (dialog?.matches('.extras-dialog')) openExtra(dialog);
  }
  window.addEventListener('hashchange', openDeepLink);
  // Wait for every deferred feature script, including one that is slow to download.
  window.addEventListener('DOMContentLoaded', openDeepLink, {once:true});
})();
