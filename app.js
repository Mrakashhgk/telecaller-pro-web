import { initAppState, state, reloadLeads } from './state.js';
import { initAuth, lockApp } from './auth.js';
import { getButtonsForScreen, bindDynamicButton } from './master/buttons.js';
import { renderRegisterDrawer, openCreateRegisterDialog } from './master/registers.js';
import { renderLeadsView } from './modules/leads.js';
import { openLeadEditModal } from './modules/leadEdit.js';
import { renderKanbanView } from './modules/kanban.js';
import { renderCalendarView } from './modules/calendar.js';
import { renderReportsView } from './modules/reports.js';
import { renderPdfReportsSubpage } from './modules/pdfReports.js';
import { renderToolsSubpage } from './modules/tools.js';
import { renderContactsSubpage } from './modules/contacts.js';
import { renderBackupSubpage } from './modules/backup.js';
import { renderTrashSubpage, purgeExpiredTrash } from './modules/trash.js';
import { renderSettingsView } from './modules/settings.js';
import { db } from './db.js';
import { showToast, escapeHTML } from './utils/helpers.js';

// Global Error Capture
window.addEventListener('error', (e) => {
  const logs = JSON.parse(localStorage.getItem('tcl_error_logs') || '[]');
  logs.push({ at: new Date().toISOString(), msg: e.message, file: e.filename, line: e.lineno });
  localStorage.setItem('tcl_error_logs', JSON.stringify(logs.slice(-50)));
});

// Service Worker Registration & Install Prompt
let deferredPrompt = null;
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./service-worker.js').catch((err) => console.warn('SW error:', err));
  });
}

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredPrompt = e;
  const btn = document.getElementById('installPwaBtn');
  if (btn) btn.classList.remove('hidden');
});

// Offline Indicator
function updateOnlineStatus() {
  const banner = document.getElementById('offlineBanner');
  if (banner) banner.classList.toggle('hidden', navigator.onLine);
}
window.addEventListener('online', updateOnlineStatus);
window.addEventListener('offline', updateOnlineStatus);

// Auto-backup every 100 changes
window.addEventListener('tcl:datachanged', async (e) => {
  if (e.detail.count % 100 === 0 && state.settings?.changeBackup) {
    const dump = await db.exportAll();
    localStorage.setItem('tcl_auto_backup_snapshot', JSON.stringify(dump));
    showToast('💾 Auto-backup snapshot updated');
  }
});

async function bootstrap() {
  updateOnlineStatus();
  await initAppState();
  applyDarkMode(Boolean(state.settings?.darkMode));

  initAuth(async () => {
    await purgeExpiredTrash();
    setupShell();
    navigateTo('leads');
  });
}

function setupShell() {
  document.getElementById('drawerUserName').textContent = state.settings?.userName || 'Telecaller';
  document.getElementById('drawerUserPhone').textContent = state.settings?.userPhone || '';
  document.getElementById('drawerUserAvatar').textContent = (state.settings?.userName || 'T')[0].toUpperCase();
  document.getElementById('trashCountBadge').textContent = String(state.trash.length);

  renderBottomNav();
  renderRegisterDrawer(() => navigateTo(state.currentRoute));

  // Drawer open/close
  const drawer = document.getElementById('sideDrawer');
  const backdrop = document.getElementById('drawerBackdrop');
  const toggleDrawer = (open) => {
    drawer.classList.toggle('open', open);
    backdrop.classList.toggle('hidden', !open);
  };

  document.getElementById('drawerToggleBtn').onclick = () => toggleDrawer(true);
  document.getElementById('closeDrawerBtn').onclick = () => toggleDrawer(false);
  backdrop.onclick = () => toggleDrawer(false);

  document.getElementById('activeRegisterBadge').onclick = () => toggleDrawer(true);
  document.getElementById('addRegisterBtn').onclick = () => {
    toggleDrawer(false);
    openCreateRegisterDialog(() => {
      renderRegisterDrawer(() => navigateTo(state.currentRoute));
      navigateTo(state.currentRoute);
    });
  };

  // Drawer menu actions
  document.querySelectorAll('[data-drawer-action]').forEach((item) => {
    item.onclick = () => {
      toggleDrawer(false);
      const act = item.dataset.drawerAction;
      if (act === 'lock') return lockApp();
      navigateTo(act);
    };
  });

  // Topbar actions
  document.getElementById('darkModeToggleBtn').onclick = async () => {
    state.settings.darkMode = !state.settings.darkMode;
    applyDarkMode(state.settings.darkMode);
    await db.saveSettings(state.settings);
  };

  document.getElementById('quickImportBtn').onclick = () => navigateTo('contacts');

  document.getElementById('installPwaBtn').onclick = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    deferredPrompt = null;
    document.getElementById('installPwaBtn').classList.add('hidden');
  };

  document.getElementById('profileShiftBtn').onclick = () => {
    const profiles = ['Default', 'Morning Shift', 'Evening Shift'];
    const cur = document.getElementById('activeProfileLabel').textContent;
    const next = profiles[(profiles.indexOf(cur) + 1) % profiles.length];
    document.getElementById('activeProfileLabel').textContent = next;
    state.activeProfileId = next.toLowerCase().replace(/\s+/g, '_');
    showToast(`Profile बदला गया: ${next}`);
  };

  // FAB New Lead
  document.getElementById('fabNewLead').onclick = () => {
    openLeadEditModal(null, () => {
      renderRegisterDrawer(() => navigateTo(state.currentRoute));
      navigateTo(state.currentRoute);
    });
  };

  window.addEventListener('tcl:navigate', (e) => navigateTo(e.detail));
}

function renderBottomNav() {
  const nav = document.getElementById('bottomNav');
  const tabs = getButtonsForScreen('nav');
  nav.innerHTML = tabs
    .map(
      (t) => `
    <button type="button" class="nav-tab ${state.currentRoute === t.actionValue ? 'active' : ''}" data-route="${t.actionValue}" data-nav-id="${t.id}">
      <i class="fa-solid ${t.icon}"></i>
      <span>${escapeHTML(t.labelHindi || t.label)}</span>
    </button>
  `
    )
    .join('');

  nav.querySelectorAll('.nav-tab').forEach((btn) => {
    btn.onclick = () => navigateTo(btn.dataset.route);
    const btnObj = state.buttons.find((b) => b.id === btn.dataset.navId);
    if (btnObj) bindDynamicButton(btn, btnObj, renderBottomNav);
  });
}

async function renderAllHistorySubpage() {
  const container = document.getElementById('view-subpage');
  const history = await db.getAll('history');
  history.sort((a, b) => (b.at || '').localeCompare(a.at || ''));

  container.innerHTML = `
    <div class="flex-between" style="margin-bottom:12px;">
      <h2>📓 All Call History (${history.length})</h2>
      <button type="button" class="btn btn-sm btn-secondary" id="backFromHistBtn">← Back</button>
    </div>
    ${
      history.length
        ? history
            .slice(0, 150)
            .map((h) => {
              const lead = state.leads.find((l) => l.id === h.leadId);
              return `
                <div class="card" style="margin-bottom:8px;">
                  <div class="flex-between">
                    <strong>${escapeHTML(lead?.name || 'Lead')} (${lead?.phone || '-'})</strong>
                    <span class="badge">${escapeHTML(h.response)}</span>
                  </div>
                  <p style="margin:4px 0;">${escapeHTML(h.remarks || '-')}</p>
                  <small class="muted">${new Date(h.at).toLocaleString('en-IN')}</small>
                </div>
              `;
            })
            .join('')
        : '<div class="card">कोई कॉल हिस्ट्री नहीं मिली।</div>'
    }
  `;
  container.querySelector('#backFromHistBtn').onclick = () => navigateTo('leads');
}

export async function navigateTo(route) {
  state.currentRoute = route;
  await reloadLeads();
  document.getElementById('trashCountBadge').textContent = String(state.trash.length);

  const mainViews = ['leads', 'kanban', 'calendar', 'reports', 'settings'];
  mainViews.forEach((v) => {
    document.getElementById(`view-${v}`).classList.toggle('hidden', v !== route);
  });
  const subpage = document.getElementById('view-subpage');
  const isSub = !mainViews.includes(route);
  subpage.classList.toggle('hidden', !isSub);

  document.getElementById('fabNewLead').classList.toggle('hidden', route !== 'leads' && route !== 'kanban');
  renderBottomNav();

  if (route === 'leads') renderLeadsView();
  else if (route === 'kanban') renderKanbanView();
  else if (route === 'calendar') renderCalendarView();
  else if (route === 'reports') renderReportsView();
  else if (route === 'settings') renderSettingsView();
  else if (route === 'pdf') renderPdfReportsSubpage();
  else if (route === 'tools') renderToolsSubpage();
  else if (route === 'contacts') renderContactsSubpage();
  else if (route === 'backup') renderBackupSubpage();
  else if (route === 'trash') renderTrashSubpage();
  else if (route === 'history') renderAllHistorySubpage();
}

function applyDarkMode(enabled) {
  document.body.classList.toggle('dark-mode', enabled);
}

bootstrap();
