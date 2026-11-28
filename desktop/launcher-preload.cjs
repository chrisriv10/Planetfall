'use strict';
const { ipcRenderer } = require('electron');

window.addEventListener('DOMContentLoaded', () => {
  const root = document.querySelector('[data-desktop-state]');
  const status = root.querySelector('[data-desktop-status]');
  const message = root.querySelector('[data-desktop-message]');
  const actions = Object.fromEntries(Array.from(root.querySelectorAll('[data-desktop-action]'), button => [
    button.dataset.desktopAction, button,
  ]));

  for (const [action, button] of Object.entries(actions)) {
    button.addEventListener('click', () => ipcRenderer.send('planetfall:launcher-action', action));
  }

  ipcRenderer.on('planetfall:launcher-state', (_event, next) => {
    const changed = root.dataset.desktopState !== next.state;
    root.dataset.desktopState = next.state;
    status.textContent = next.title;
    message.textContent = next.message;
    actions.online.disabled = next.busy;
    actions.offline.disabled = next.busy;
    actions.retry.hidden = !next.retry;
    actions.menu.hidden = !next.canReturn;
    if (changed && next.retry) actions.retry.focus();
    if (changed && next.state === 'menu') actions.offline.focus();
  });
}, { once: true });
