import { db } from '../db.js';
import { state, initAppState } from '../state.js';
import { todayISO } from '../utils/date.js';
import { showModal, showToast } from '../utils/helpers.js';

export function renderBackupSubpage() {
  const container = document.getElementById('view-subpage');
  container.innerHTML = `
    <div class="flex-between" style="margin-bottom:12px;">
      <h2>💾 Backup & Restore</h2>
      <button type="button" class="btn btn-sm btn-secondary" id="backFromBackupBtn">← Back</button>
    </div>

    <div class="card" style="margin-bottom:14px;">
      <h3>📤 Export Data</h3>
      <p class="muted" style="margin:6px 0 12px;">अपना पूरा डेटा JSON, XLSX, XLS या CSV में सुरक्षित डाउनलोड करें।</p>
      <div class="flex-wrap">
        <button type="button" class="btn btn-primary" id="expJsonBtn">📦 Full JSON Backup</button>
        <button type="button" class="btn btn-success" id="expXlsxBtn">📊 Excel (.xlsx)</button>
        <button type="button" class="btn btn-secondary" id="expCsvBtn">📄 CSV (PapaParse)</button>
      </div>
    </div>

    <div class="card">
      <h3>📥 Restore Backup</h3>
      <p class="muted" style="margin:6px 0 12px;">JSON बैकअप फ़ाइल चुनें (Merge या Replace मोड उपलब्ध)।</p>
      <input type="file" id="restoreJsonInput" accept=".json" class="input" />
    </div>
  `;

  container.querySelector('#backFromBackupBtn').onclick = () => {
    window.dispatchEvent(new CustomEvent('tcl:navigate', { detail: 'leads' }));
  };

  container.querySelector('#expJsonBtn').onclick = async () => {
    const dump = await db.exportAll();
    const blob = new Blob([JSON.stringify(dump, null, 2)], { type: 'application/json' });
    downloadBlob(blob, `TCL-Backup-${todayISO()}.json`);
    showToast('✅ JSON बैकअप डाउनलोड हो गया');
  };

  container.querySelector('#expXlsxBtn').onclick = () => {
    if (!window.XLSX) return;
    const ws = XLSX.utils.json_to_sheet(state.leads);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Leads');
    XLSX.writeFile(wb, `TCL-Leads-${todayISO()}.xlsx`);
    showToast('✅ Excel फ़ाइल डाउनलोड हो गई');
  };

  container.querySelector('#expCsvBtn').onclick = () => {
    if (!window.Papa) return;
    const csv = Papa.unparse(state.leads);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    downloadBlob(blob, `TCL-Leads-${todayISO()}.csv`);
    showToast('✅ CSV फ़ाइल डाउनलोड हो गई');
  };

  container.querySelector('#restoreJsonInput').onchange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const dump = JSON.parse(ev.target.result);
        const leadCount = dump.stores?.leads?.length || 0;
        showModal({
          title: '🔍 Restore Preview',
          bodyHTML: `
            <p>Backup Date: <strong>${dump.exportedAt || '-'}</strong></p>
            <p>Total Leads in Backup: <strong>${leadCount}</strong></p>
            <div class="form-group" style="margin-top:12px;">
              <label>Restore Mode चुनें:</label>
              <select id="restoreModeSel" class="select">
                <option value="merge">Merge (मौजूदा डेटा में जोड़ें)</option>
                <option value="replace">Replace (पुराना हटाकर नया डालें)</option>
              </select>
            </div>
          `,
          footerHTML: `<button type="button" class="btn btn-primary" id="confirmRestoreBtn">🚀 Restore Now</button>`,
          onMount: (host, close) => {
            host.querySelector('#confirmRestoreBtn').onclick = async () => {
              const mode = host.querySelector('#restoreModeSel').value;
              await db.importAll(dump, mode);
              await initAppState();
              showToast('🎉 डेटा सफलतापूर्वक Restore हो गया');
              close();
              window.dispatchEvent(new CustomEvent('tcl:navigate', { detail: 'leads' }));
            };
          }
        });
      } catch (err) {
        showToast('अमान्य बैकअप फ़ाइल');
      }
    };
    reader.readAsText(file);
  };
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
