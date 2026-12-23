'use strict';

const page = document.body;
const sidebar = document.getElementById('sidebar');
const collapseButton = document.querySelector('.v4-collapse');
const expandButton = document.querySelector('.v4-expand');
const themeButton = document.querySelector('[data-theme-toggle]');
const navigation = document.querySelector('.v4-nav');
const links = [...navigation.querySelectorAll('a.v4-link')];
const sections = [...document.querySelectorAll('.content-section')];
const main = document.getElementById('main-content');
const narrowViewport = window.matchMedia('(max-width: 700px)');

function setCollapsed(collapsed) {
  page.classList.toggle('is-collapsed', collapsed);
  sidebar.hidden = collapsed;
  expandButton.hidden = !collapsed;
  collapseButton.setAttribute('aria-expanded', String(!collapsed));
  expandButton.setAttribute('aria-expanded', String(!collapsed));
  (collapsed ? expandButton : collapseButton).focus();
}

collapseButton.addEventListener('click', () => setCollapsed(true));
expandButton.addEventListener('click', () => setCollapsed(false));

themeButton.addEventListener('click', () => {
  const dark = page.classList.toggle('is-dark');
  themeButton.setAttribute('aria-pressed', String(dark));
  themeButton.setAttribute('aria-label', dark ? 'Switch to light theme' : 'Switch to dark theme');
});

function showSection(hash, revealArrow) {
  const active = links.find(link => link.hash === hash) || links[0];
  for (const link of links) {
    const current = link === active;
    link.classList.toggle('current', current);
    link.classList.toggle('is-arrow-active', current && revealArrow && link.classList.contains('v4-arrow-target'));
    if (current) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  for (const section of sections) section.hidden = section.id !== active.hash.slice(1);
  active.scrollIntoView({ block: 'nearest' });
}

navigation.addEventListener('click', event => {
  const link = event.target.closest('a.v4-link');
  if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  showSection(link.hash, true);
  if (narrowViewport.matches) {
    setCollapsed(true);
    main.focus();
  }
});
window.addEventListener('hashchange', () => showSection(window.location.hash, true));
showSection(window.location.hash, Boolean(window.location.hash));

document.querySelector('.skip-link').addEventListener('click', event => {
  event.preventDefault();
  if (narrowViewport.matches) setCollapsed(true);
  main.focus();
});

// shortcut: illustrative count resets on reload; add storage before reporting real monthly totals.
let pokes = 0;
const counter = document.querySelector('.v4-counter-value');
document.querySelector('.v4-poke').addEventListener('click', () => {
  counter.textContent = String(++pokes);
});

const pendingDialog = document.getElementById('pending-dialog');
for (const button of document.querySelectorAll('[data-pending]')) {
  button.addEventListener('click', () => {
    document.getElementById('pending-title').textContent = button.dataset.pending;
    document.getElementById('pending-message').textContent = button.dataset.message;
    pendingDialog.showModal();
  });
}
