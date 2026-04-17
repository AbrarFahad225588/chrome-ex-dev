/* ────────────────────────────────────────────────────
   popup.js  —  AutoFill Chrome Extension
   Fetches user from JSONPlaceholder → fills form
──────────────────────────────────────────────────── */

const BASE_URL = 'https://jsonplaceholder.typicode.com/users/';

/* ── State ─────────────────────────────────────────── */
let currentUserId = 1;
let fetchedUser   = null;

/* ── DOM refs ──────────────────────────────────────── */
const userIdEl    = document.getElementById('userId');
const apiUrlEl    = document.getElementById('apiUrl');
const decBtn      = document.getElementById('decBtn');
const incBtn      = document.getElementById('incBtn');
const fetchBtn    = document.getElementById('fetchBtn');
const statusBar   = document.getElementById('statusBar');
const userCard    = document.getElementById('userCard');
const userAvatar  = document.getElementById('userAvatar');
const userNameEl  = document.getElementById('userName');
const userEmailEl = document.getElementById('userEmail');
const userCompany = document.getElementById('userCompany');
const preview     = document.getElementById('preview');
const previewGrid = document.getElementById('previewGrid');
const fillBtn     = document.getElementById('fillBtn');
const fillResult  = document.getElementById('fillResult');

/* ── Helpers ───────────────────────────────────────── */
function setStatus(type, html) {
  const map = {
    idle:    `<span class="status-idle">${html}</span>`,
    loading: `<span class="status-loading"><span class="spinner"></span>${html}</span>`,
    ok:      `<span class="status-ok">${html}</span>`,
    error:   `<span class="status-err">${html}</span>`,
  };
  statusBar.innerHTML = map[type] || html;
}

function initials(name) {
  return name.split(' ').slice(0, 2).map(w => w[0].toUpperCase()).join('');
}

function updateApiUrl() {
  apiUrlEl.textContent = `${BASE_URL}${currentUserId}`;
}

function showFillResult(type, msg) {
  fillResult.className = `fill-result ${type}`;
  fillResult.textContent = msg;
  fillResult.classList.remove('hidden');
  setTimeout(() => fillResult.classList.add('hidden'), 4000);
}

/* ── ID increment / decrement ──────────────────────── */
decBtn.addEventListener('click', () => {
  if (currentUserId <= 1) return;
  currentUserId--;
  userIdEl.textContent = currentUserId;
  updateApiUrl();
  resetUI();
});

incBtn.addEventListener('click', () => {
  if (currentUserId >= 10) return;
  currentUserId++;
  userIdEl.textContent = currentUserId;
  updateApiUrl();
  resetUI();
});

function resetUI() {
  fetchedUser = null;
  userCard.classList.add('hidden');
  preview.classList.add('hidden');
  fillBtn.classList.add('hidden');
  fillResult.classList.add('hidden');
  setStatus('idle', `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg> Click Fetch to load user data`);
}

/* ── Fetch user data ───────────────────────────────── */
fetchBtn.addEventListener('click', async () => {
  setStatus('loading', 'Fetching user data…');
  fetchBtn.disabled = true;
  userCard.classList.add('hidden');
  preview.classList.add('hidden');
  fillBtn.classList.add('hidden');
  fillResult.classList.add('hidden');

  try {
    const res  = await fetch(`${BASE_URL}${currentUserId}`);
    if (!res.ok) throw new Error(`HTTP ${res.status} — ${res.statusText}`);
    const user = await res.json();
    fetchedUser = user;

    renderUserCard(user);
    renderPreview(user);

    setStatus('ok', `User #${user.id} loaded — ${user.name}`);
    userCard.classList.remove('hidden');
    preview.classList.remove('hidden');
    fillBtn.classList.remove('hidden');

  } catch (err) {
    setStatus('error', `Fetch failed: ${err.message}`);
  } finally {
    fetchBtn.disabled = false;
  }
});

/* ── Render user card ──────────────────────────────── */
function renderUserCard(user) {
  userAvatar.textContent    = initials(user.name);
  userNameEl.textContent    = user.name;
  userEmailEl.textContent   = user.email;
  userCompany.textContent   = user.company?.name || '—';
}

/* ── Render preview rows ───────────────────────────── */
function renderPreview(user) {
  const fields = [
    ['name',       user.name],
    ['username',   user.username],
    ['email',      user.email],
    ['phone',      user.phone],
    ['website',    user.website],
    ['street',     user.address?.street],
    ['suite',      user.address?.suite],
    ['city',       user.address?.city],
    ['zipcode',    user.address?.zipcode],
    ['lat',        user.address?.geo?.lat],
    ['lng',        user.address?.geo?.lng],
    ['company',    user.company?.name],
    ['catchPhrase',user.company?.catchPhrase],
    ['bs',         user.company?.bs],
  ];

  previewGrid.innerHTML = fields.map(([key, val]) => `
    <div class="preview-row">
      <span class="preview-key">${key}</span>
      <span class="preview-val">${val || '—'}</span>
    </div>
  `).join('');
}

/* ── Fill form on active tab ───────────────────────── */
fillBtn.addEventListener('click', async () => {
  if (!fetchedUser) return;

  fillBtn.disabled = true;

  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

    if (!tab?.id) throw new Error('No active tab found.');

    /* Inject content script first (safe to call multiple times) */
    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      files:  ['content.js'],
    });

    /* Send the user payload to the content script */
    const response = await chrome.tabs.sendMessage(tab.id, {
      action: 'FILL_FORM',
      user:   fetchedUser,
    });

    if (response?.success) {
      showFillResult('success', `✓ ${response.filled} field(s) filled successfully`);
    } else {
      showFillResult('error', response?.error || 'Fill failed — check the tab.');
    }

  } catch (err) {
    showFillResult('error', `Error: ${err.message}`);
  } finally {
    fillBtn.disabled = false;
  }
});