import { db } from '../db.js';
import { state } from '../state.js';
import { uid, showModal, showToast } from '../utils/helpers.js';

export function openCustomFieldsManager(onDone) {
  const renderList = () =>
    state.customFields.length
      ? state.customFields
          .map(
            (cf) => `
          <div class="flex-between card" style="margin-bottom:8px;">
            <div>
              <strong>${cf.labelHindi || cf.label}</strong>
              <span class="muted">(${cf.dataType})</span>
            </div>
            <button type="button" class="btn btn-xs btn-danger" data-del-cf="${cf.id}">🗑</button>
          </div>
        `
          )
          .join('')
      : '<p class="muted">अभी कोई Custom Field नहीं जोड़ा गया है।</p>';

  showModal({
    title: '✨ Custom Fields Manager',
    bodyHTML: `
      <div id="cfList">${renderList()}</div>
      <hr style="margin:12px 0; border-color:var(--border);" />
      <h4>नया फ़ील्ड जोड़ें</h4>
      <div class="grid-2">
        <div class="form-group">
          <label>Field Name (English)</label>
          <input id="cfLabel" class="input" placeholder="e.g. Budget / City" />
        </div>
        <div class="form-group">
          <label>हिंदी नाम</label>
          <input id="cfHindi" class="input" placeholder="उदा. बजट / शहर" />
        </div>
      </div>
      <div class="form-group">
        <label>Data Type</label>
        <select id="cfType" class="select">
          <option value="text">Text</option>
          <option value="number">Number</option>
          <option value="date">Date</option>
        </select>
      </div>
    `,
    footerHTML: `<button type="button" class="btn btn-primary" id="addCfBtn">＋ Add Field</button>`,
    onMount: (host) => {
      host.querySelector('#addCfBtn').onclick = async () => {
        const label = host.querySelector('#cfLabel').value.trim();
        if (!label) return showToast('Field नाम लिखें');
        const cf = {
          id: uid('cf'),
          key: label.toLowerCase().replace(/\s+/g, '_'),
          label,
          labelHindi: host.querySelector('#cfHindi').value.trim() || label,
          dataType: host.querySelector('#cfType').value,
          defaultValue: '',
          position: state.customFields.length + 1,
          isActive: true
        };
        await db.put('customFields', cf.id, cf);
        state.customFields.push(cf);
        host.querySelector('#cfList').innerHTML = renderList();
        host.querySelector('#cfLabel').value = '';
        host.querySelector('#cfHindi').value = '';
        showToast('Custom Field जोड़ा गया');
        if (onDone) onDone();
      };

      host.querySelector('#cfList').onclick = async (e) => {
        const id = e.target.dataset.delCf;
        if (!id) return;
        await db.remove('customFields', id);
        state.customFields = state.customFields.filter((c) => c.id !== id);
        host.querySelector('#cfList').innerHTML = renderList();
        showToast('फ़ील्ड हटाया गया');
      };
    }
  });
}
