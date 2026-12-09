import { db } from '../db.js';
import { state, getNextSerialForRegister, reloadLeads } from '../state.js';
import { normalizePhone } from '../utils/phone.js';
import { todayISO, parseSmartDate } from '../utils/date.js';
import { uid, escapeHTML, showToast } from '../utils/helpers.js';

export function renderContactsSubpage() {
  const container = document.getElementById('view-subpage');
  container.innerHTML = `
    <div class="flex-between" style="margin-bottom:12px;">
      <h2>📥 Contacts & Excel Import</h2>
      <button type="button" class="btn btn-sm btn-secondary" id="backFromContactsBtn">← Back</button>
    </div>

    <div class="grid-2" style="margin-bottom:14px;">
      <div class="card">
        <h3>📱 Phone Contacts Picker</h3>
        <p class="muted" style="margin:8px 0;">मोबाइल ब्राउज़र से सीधे कॉन्टैक्ट्स चुनकर इम्पोर्ट करें।</p>
        <button type="button" class="btn btn-primary" id="pickPhoneContactsBtn">📇 Select Phone Contacts</button>
      </div>

      <div class="card">
        <h3>📊 Excel / CSV Sheet Import</h3>
        <p class="muted" style="margin:8px 0;">.xlsx, .xls या .csv फ़ाइल चुनें और लीड्स चुन-चुन कर इम्पोर्ट करें।</p>
        <input type="file" id="excelSheetInput" accept=".xlsx,.xls,.csv" class="input" />
      </div>
    </div>

    <div id="excelPreviewHost"></div>
  `;

  container.querySelector('#backFromContactsBtn').onclick = () => {
    window.dispatchEvent(new CustomEvent('tcl:navigate', { detail: 'leads' }));
  };

  container.querySelector('#pickPhoneContactsBtn').onclick = async () => {
    if (!('contacts' in navigator && 'select' in navigator.contacts)) {
      return showToast('Contact Picker API केवल समर्थित मोबाइल ब्राउज़र में चलता है');
    }
    try {
      const picked = await navigator.contacts.select(['name', 'tel'], { multiple: true });
      let added = 0;
      for (const c of picked) {
        const phone = normalizePhone(c.tel?.[0]);
        if (phone.length === 10) {
          await insertLeadRecord(c.name?.[0] || 'Contact', phone);
          added++;
        }
      }
      await reloadLeads();
      showToast(`✅ ${added} कॉन्टैक्ट्स इम्पोर्ट हुए`);
    } catch (err) {
      showToast('Contact selection रद्द किया गया');
    }
  };

  container.querySelector('#excelSheetInput').onchange = (e) => {
    const file = e.target.files?.[0];
    if (!file || !window.XLSX) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const wb = XLSX.read(ev.target.result, { type: 'array' });
      const sheet = wb.Sheets[wb.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json(sheet);
      renderExcelPreview(rows);
    };
    reader.readAsArrayBuffer(file);
  };
}

function renderExcelPreview(rows) {
  const host = document.getElementById('excelPreviewHost');
  if (!rows.length) {
    host.innerHTML = '<div class="card">शीट खाली है।</div>';
    return;
  }

  host.innerHTML = `
    <div class="card">
      <div class="flex-between" style="margin-bottom:10px;">
        <strong>Preview (${rows.length} Rows)</strong>
        <button type="button" class="btn btn-success" id="importSelectedRowsBtn">✅ Import Selected</button>
      </div>
      <div class="leads-table-wrap">
        <table class="leads-table">
          <thead>
            <tr>
              <th><input type="checkbox" id="impAllChk" checked /></th>
              <th>Name</th>
              <th>Phone</th>
              <th>Response</th>
              <th>Next Date</th>
            </tr>
          </thead>
          <tbody>
            ${rows
              .slice(0, 200)
              .map((r, i) => {
                const name = r.Name || r.name || r.Client || r['Client Name'] || `Lead ${i + 1}`;
                const phone = normalizePhone(r.Phone || r.phone || r.Mobile || r.mobile || r.Number || '');
                const resp = r.Response || r.Status || 'Pending';
                const nd = parseSmartDate(r.NextDate || r['Next Date'] || r.Date || '');
                return `
                  <tr>
                    <td><input type="checkbox" class="imp-row-chk" data-idx="${i}" ${phone.length === 10 ? 'checked' : ''} /></td>
                    <td>${escapeHTML(name)}</td>
                    <td class="mono">${phone || 'Invalid'}</td>
                    <td>${escapeHTML(resp)}</td>
                    <td class="mono">${nd || '-'}</td>
                  </tr>
                `;
              })
              .join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;

  host.querySelector('#impAllChk').onchange = (e) => {
    host.querySelectorAll('.imp-row-chk').forEach((c) => (c.checked = e.target.checked));
  };

  host.querySelector('#importSelectedRowsBtn').onclick = async () => {
    let count = 0;
    for (const chk of host.querySelectorAll('.imp-row-chk:checked')) {
      const r = rows[Number(chk.dataset.idx)];
      const name = r.Name || r.name || r.Client || r['Client Name'] || 'Client';
      const phone = normalizePhone(r.Phone || r.phone || r.Mobile || r.mobile || r.Number || '');
      if (phone.length === 10) {
        await insertLeadRecord(
          name,
          phone,
          r.Response || r.Status || 'Pending',
          parseSmartDate(r.NextDate || r['Next Date'] || r.Date || ''),
          r.Remarks || r.Notes || ''
        );
        count++;
      }
    }
    await reloadLeads();
    showToast(`🎉 ${count} लीड्स इम्पोर्ट हो गईं`);
    window.dispatchEvent(new CustomEvent('tcl:navigate', { detail: 'leads' }));
  };
}

async function insertLeadRecord(name, phone, response = 'Pending', nextDate = '', remarks = '') {
  const id = uid('lead');
  const lead = {
    id,
    registerId: state.activeRegisterId,
    serial: getNextSerialForRegister(state.activeRegisterId),
    name,
    phone,
    phonesAlt: [],
    telecaller: state.settings?.userName || 'Telecaller',
    response,
    priority: 'Warm',
    tags: [],
    dealValue: '',
    product: '',
    source: 'Import',
    callDate: todayISO(),
    nextDate,
    nextTime: '',
    address: '',
    remarks,
    callCount: 0,
    customFields: {},
    isFavorite: false,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
  await db.put('leads', id, lead);
  state.leads.push(lead);
}
