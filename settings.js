import { db } from '../db.js';
import { state, resetDefaults } from '../state.js';
import { lockApp } from '../auth.js';
import { openCustomFieldsManager } from '../master/customFields.js';
import { openButtonEditor } from '../master/buttons.js';
import { showToast, escapeHTML } from '../utils/helpers.js';

export function renderSettingsView() {
  const container = document.getElementById('view-settings');
  const s = state.settings;

  container.innerHTML = `
    <div class="flex-between" style="margin-bottom:12px;">
      <h2>⚙️ Settings & Master Controls</h2>
      <button type="button" class="btn btn-sm btn-danger" id="settingsLockBtn">🔐 Lock App</button>
    </div>

    <div class="card" style="margin-bottom:12px;">
      <h3>👤 Profile & Targets</h3>
      <div class="grid-2" style="margin-top:8px;">
        <div class="form-group">
          <label>आपका नाम</label>
          <input id="setUserName" class="input" value="${escapeHTML(s.userName)}" />
        </div>
        <div class="form-group">
          <label>Daily Call Target</label>
          <input id="setTarget" class="input mono" type="number" value="${s.target}" />
        </div>
      </div>
      <div class="grid-2">
        <div class="form-group">
          <label>Currency</label>
          <input id="setCurrency" class="input" value="${escapeHTML(s.currency)}" />
        </div>
        <div class="form-group">
          <label>Change 4-Digit PIN</label>
          <input id="setPin" class="input mono" type="password" maxlength="4" placeholder="नया PIN (वैकल्पिक)" />
        </div>
      </div>
      <div class="form-group">
        <label>WhatsApp Template #1</label>
        <textarea id="setTpl1" class="textarea">${escapeHTML(s.tpl1)}</textarea>
      </div>
      <button type="button" class="btn btn-primary" id="saveSettingsBtn">💾 Save Profile Settings</button>
    </div>

    <div class="card" style="margin-bottom:12px;">
      <h3>🎛 Master Rule & Customization</h3>
      <div class="flex-wrap" style="margin-top:10px;">
        <button type="button" class="btn btn-secondary" id="manageCustomFieldsBtn">✨ Custom Fields (${state.customFields.length})</button>
        <button type="button" class="btn btn-secondary" id="addOutcomeBtn">＋ New Outcome Button</button>
        <button type="button" class="btn btn-secondary" id="addRemarkBtn">＋ New Remark Chip</button>
        <button type="button" class="btn btn-secondary" id="reqNotifBtn">🔔 Enable Notifications</button>
        <button type="button" class="btn btn-warning" id="resetButtonsBtn">🔄 Reset Buttons to Default</button>
      </div>
    </div>

    <div class="card">
      <h3>🛡️ Safety & Error Logs</h3>
      <div class="flex-wrap" style="margin-top:10px;">
        <button type="button" class="btn btn-secondary" id="exportErrLogBtn">📋 Export Error Log</button>
        <button type="button" class="btn btn-danger" id="factoryResetBtn">⚠️ Reset All Data</button>
      </div>
    </div>
  `;

  container.querySelector('#settingsLockBtn').onclick = lockApp;

  container.querySelector('#saveSettingsBtn').onclick = async () => {
    s.userName = container.querySelector('#setUserName').value.trim() || s.userName;
    s.target = Number(container.querySelector('#setTarget').value) || 50;
    s.currency = container.querySelector('#setCurrency').value.trim() || '₹';
    s.tpl1 = container.querySelector('#setTpl1').value;
    const newPin = container.querySelector('#setPin').value.trim();
    if (newPin) {
      if (!/^\d{4}$/.test(newPin)) return showToast('PIN 4 अंकों का होना चाहिए');
      s.pin = newPin;
    }
    await db.saveSettings(s);
    showToast('✅ Settings सेव हो गईं');
  };

  container.querySelector('#manageCustomFieldsBtn').onclick = () => openCustomFieldsManager();
  container.querySelector('#addOutcomeBtn').onclick = () => openButtonEditor(null, 'outcome', renderSettingsView);
  container.querySelector('#addRemarkBtn').onclick = () => openButtonEditor(null, 'remark', renderSettingsView);

  container.querySelector('#reqNotifBtn').onclick = async () => {
    if (!('Notification' in window)) return showToast('Notifications समर्थित नहीं हैं');
    const perm = await Notification.requestPermission();
    showToast(`Notification Permission: ${perm}`);
  };

  container.querySelector('#resetButtonsBtn').onclick = async () => {
    await resetDefaults();
    showToast('सभी बटन डिफ़ॉल्ट पर रीसेट किए गए');
  };

  container.querySelector('#exportErrLogBtn').onclick = () => {
    const logs = localStorage.getItem('tcl_error_logs') || '[]';
    const blob = new Blob([logs], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'tcl-error-log.json';
    a.click();
  };

  container.querySelector('#factoryResetBtn').onclick = async () => {
    const confirmWord = prompt('सभी डेटा हमेशा के लिए मिटाने के लिए DELETE टाइप करें:');
    if (confirmWord !== 'DELETE') return;
    const dump = await db.exportAll();
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(dump)], { type: 'application/json' }));
    a.download = 'TCL-AutoBackup-BeforeReset.json';
    a.click();

    for (const st of ['leads', 'history', 'attachments', 'customFields', 'followupChain', 'trash', 'registers', 'buttons', 'settings']) {
      await db.clearStore(st);
    }
    localStorage.clear();
    sessionStorage.clear();
    location.reload();
  };
}
