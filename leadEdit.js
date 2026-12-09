import { db } from '../db.js';
import { state, getNextSerialForRegister, reloadLeads } from '../state.js';
import { normalizePhone } from '../utils/phone.js';
import { todayISO, QUICK_DATE_PRESETS } from '../utils/date.js';
import { uid, escapeHTML, showModal, showToast } from '../utils/helpers.js';
import { moveLeadToTrash } from './leads.js';

export async function openLeadEditModal(existingLead = null, onSaved = null) {
  const isEdit = Boolean(existingLead);
  const regId = existingLead ? existingLead.registerId : state.activeRegisterId;
  const lead = existingLead
    ? { ...existingLead }
    : {
        id: uid('lead'),
        registerId: regId,
        serial: getNextSerialForRegister(regId),
        name: '',
        phone: '',
        phonesAlt: [],
        telecaller: state.settings?.userName || 'Telecaller',
        response: 'Pending',
        priority: 'Warm',
        tags: [],
        dealValue: '',
        product: '',
        source: '',
        callDate: todayISO(),
        nextDate: '',
        nextTime: '',
        address: '',
        remarks: '',
        callCount: 0,
        customFields: {},
        isFavorite: false,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };

  const allHistory = isEdit ? (await db.getAll('history')).filter((h) => h.leadId === lead.id) : [];
  const allAttachments = isEdit ? (await db.getAll('attachments')).filter((a) => a.leadId === lead.id) : [];

  showModal({
    title: isEdit ? `✏️ Edit Lead (${lead.name})` : '＋ नई Lead जोड़ें',
    bodyHTML: `
      <div class="tabs-bar">
        <button type="button" class="tab-btn active" data-ltab="details">📋 Details</button>
        <button type="button" class="tab-btn" data-ltab="extra">✨ Extra & Files (${allAttachments.length})</button>
        <button type="button" class="tab-btn" data-ltab="history">📓 History (${allHistory.length})</button>
      </div>

      <div id="ltab-details">
        <div class="grid-2">
          <div class="form-group">
            <label>Register</label>
            <select id="leReg" class="select">
              ${state.registers.map((r) => `<option value="${r.id}" ${r.id === lead.registerId ? 'selected' : ''}>Register ${r.name}</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label>Serial # (Smart)</label>
            <input id="leSerial" class="input mono" type="number" min="1" value="${lead.serial}" />
          </div>
        </div>

        <div class="grid-2">
          <div class="form-group">
            <label>Client Name *</label>
            <input id="leName" class="input" value="${escapeHTML(lead.name)}" placeholder="ग्राहक का पूरा नाम" />
          </div>
          <div class="form-group">
            <label>Phone * (+91 Auto)</label>
            <input id="lePhone" class="input mono" type="tel" maxlength="13" value="${escapeHTML(lead.phone)}" placeholder="9876543210" />
          </div>
        </div>

        <div class="grid-2">
          <div class="form-group">
            <label>Response / Status</label>
            <select id="leResponse" class="select">
              ${['Pending', 'Sunday Visit', 'Interested', 'Call Later', 'Busy', 'No Answer', 'Not Interested', 'Converted', 'Unreachable']
                .map((opt) => `<option value="${opt}" ${lead.response === opt ? 'selected' : ''}>${opt}</option>`)
                .join('')}
            </select>
          </div>
          <div class="form-group">
            <label>Priority</label>
            <select id="lePriority" class="select">
              <option value="Hot" ${lead.priority === 'Hot' ? 'selected' : ''}>🔥 Hot</option>
              <option value="Warm" ${lead.priority === 'Warm' ? 'selected' : ''}>☀️ Warm</option>
              <option value="Cold" ${lead.priority === 'Cold' ? 'selected' : ''}>❄️ Cold</option>
            </select>
          </div>
        </div>

        <div class="grid-2">
          <div class="form-group">
            <label>Next Calling Date</label>
            <input id="leNextDate" class="input mono" type="date" value="${lead.nextDate || ''}" />
          </div>
          <div class="form-group">
            <label>Next Time</label>
            <input id="leNextTime" class="input mono" type="time" value="${lead.nextTime || ''}" />
          </div>
        </div>

        <div class="form-group">
          <label>Quick Date Shortcuts (13)</label>
          <div class="flex-wrap" id="leQuickDates">
            ${QUICK_DATE_PRESETS.map((qd) => `<button type="button" class="btn btn-xs btn-secondary" data-qd="${qd.getDate()}">${qd.labelHindi}</button>`).join('')}
          </div>
        </div>

        <div class="form-group">
          <div class="flex-between">
            <label>Remarks</label>
            <button type="button" class="btn btn-xs btn-primary" id="leVoiceBtn">🎤 Voice Note</button>
          </div>
          <textarea id="leRemarks" class="textarea" placeholder="कॉल नोट्स लिखें या बोलकर टाइप करें...">${escapeHTML(lead.remarks)}</textarea>
        </div>
      </div>

      <div id="ltab-extra" class="hidden">
        <div class="grid-2">
          <div class="form-group">
            <label>Deal Value (${state.settings?.currency || '₹'})</label>
            <input id="leDeal" class="input mono" type="number" value="${lead.dealValue || ''}" />
          </div>
          <div class="form-group">
            <label>Product / Service</label>
            <input id="leProduct" class="input" value="${escapeHTML(lead.product || '')}" />
          </div>
        </div>
        <div class="form-group">
          <label>Alternate Phones (comma separated)</label>
          <input id="leAltPhones" class="input mono" value="${(lead.phonesAlt || []).join(', ')}" />
        </div>
        <div class="form-group">
          <label>Tags (comma separated)</label>
          <input id="leTags" class="input" value="${(lead.tags || []).join(', ')}" placeholder="VIP, Sunday, Loan" />
        </div>
        <div class="form-group">
          <label>Address (Google Maps Link Auto)</label>
          <input id="leAddress" class="input" value="${escapeHTML(lead.address || '')}" placeholder="पूरा पता" />
        </div>
        ${state.customFields
          .map(
            (cf) => `
          <div class="form-group">
            <label>✨ ${escapeHTML(cf.labelHindi || cf.label)}</label>
            <input class="input le-cf" data-cf-key="${cf.key}" type="${cf.dataType}" value="${escapeHTML(lead.customFields?.[cf.key] || '')}" />
          </div>
        `
          )
          .join('')}
        <div class="form-group">
          <label>📎 Attachments (Photo/PDF, max 5, 5MB each)</label>
          <input id="leFileInput" type="file" accept="image/*,.pdf" multiple class="input" />
          <div id="leAttachList" style="margin-top:8px;">
            ${allAttachments.map((a) => `<div class="badge" style="margin-right:6px;">📄 ${escapeHTML(a.name)}</div>`).join('')}
          </div>
        </div>
      </div>

      <div id="ltab-history" class="hidden">
        ${
          allHistory.length
            ? allHistory
                .sort((a, b) => (b.at || '').localeCompare(a.at || ''))
                .map(
                  (h) => `
              <div class="card" style="margin-bottom:8px;">
                <div class="flex-between">
                  <span class="badge">${escapeHTML(h.response || h.historyType)}</span>
                  <small class="muted">${new Date(h.at).toLocaleString('en-IN')}</small>
                </div>
                <p style="margin-top:4px;">${escapeHTML(h.remarks || '-')}</p>
              </div>
            `
                )
                .join('')
            : '<p class="muted">अभी कोई कॉल हिस्ट्री नहीं है।</p>'
        }
      </div>
    `,
    footerHTML: `
      ${isEdit ? `<button type="button" class="btn btn-danger" id="leDeleteBtn">🗑 Delete</button>` : ''}
      <button type="button" class="btn btn-secondary" id="leCancelBtn">Cancel</button>
      <button type="button" class="btn btn-primary" id="leSaveBtn">💾 Save Lead</button>
    `,
    onMount: (host, close) => {
      // Tab switcher
      host.querySelectorAll('[data-ltab]').forEach((tb) => {
        tb.onclick = () => {
          host.querySelectorAll('[data-ltab]').forEach((x) => x.classList.remove('active'));
          tb.classList.add('active');
          ['details', 'extra', 'history'].forEach((id) => {
            host.querySelector(`#ltab-${id}`).classList.toggle('hidden', id !== tb.dataset.ltab);
          });
        };
      });

      // Register change updates smart serial
      host.querySelector('#leReg').onchange = (e) => {
        if (!isEdit) {
          host.querySelector('#leSerial').value = getNextSerialForRegister(e.target.value);
        }
      };

      // Quick dates
      host.querySelectorAll('[data-qd]').forEach((b) => {
        b.onclick = () => {
          host.querySelector('#leNextDate').value = b.dataset.qd;
        };
      });

      // Web Speech Voice Note
      host.querySelector('#leVoiceBtn').onclick = () => {
        const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (!SR) return showToast('इस ब्राउज़र में Voice Recognition उपलब्ध नहीं है');
        const rec = new SR();
        rec.lang = 'hi-IN';
        rec.onresult = (ev) => {
          const text = ev.results[0][0].transcript;
          const box = host.querySelector('#leRemarks');
          box.value = `${box.value} ${text}`.trim();
          showToast('Voice note जोड़ा गया');
        };
        rec.start();
        showToast('🎙 बोलिए... सुन रहे हैं');
      };

      // Attachments
      const pendingAttachments = [];
      host.querySelector('#leFileInput').onchange = async (e) => {
        const files = Array.from(e.target.files || []).slice(0, 5);
        for (const f of files) {
          if (f.size > 5 * 1024 * 1024) {
            showToast(`${f.name} 5MB से बड़ा है`);
            continue;
          }
          const dataUrl = await new Promise((res) => {
            const reader = new FileReader();
            reader.onload = () => res(reader.result);
            reader.readAsDataURL(f);
          });
          pendingAttachments.push({
            id: uid('att'),
            leadId: lead.id,
            type: f.type,
            name: f.name,
            size: f.size,
            dataUrl,
            createdAt: new Date().toISOString()
          });
        }
        showToast(`${pendingAttachments.length} फ़ाइल तैयार`);
      };

      host.querySelector('#leCancelBtn').onclick = close;

      if (isEdit) {
        host.querySelector('#leDeleteBtn').onclick = async () => {
          await moveLeadToTrash(lead.id);
          await reloadLeads();
          showToast('Lead Trash में भेजी गई');
          close();
          if (onSaved) onSaved();
        };
      }

      host.querySelector('#leSaveBtn').onclick = async () => {
        const name = host.querySelector('#leName').value.trim();
        const phone = normalizePhone(host.querySelector('#lePhone').value);
        if (!name) return showToast('Client Name आवश्यक है');
        if (phone.length !== 10) return showToast('10 अंकों का सही मोबाइल नंबर डालें');

        const chosenRegId = host.querySelector('#leReg').value;

        // Duplicate Check across registers
        const dup = state.leads.find((l) => l.phone === phone && l.id !== lead.id);
        if (dup) {
          const dupReg = state.registers.find((r) => r.id === dup.registerId)?.name || 'A';
          const choice = prompt(
            `यह नंबर Register [${dupReg}] में पहले से है (${dup.name})।\n1 लिखें: दोनों में रखें\n2 लिखें: यहाँ Shift करें\nCancel: रद्द करें`,
            '1'
          );
          if (choice === null) return;
          if (choice.trim() === '2') {
            await db.remove('leads', dup.id);
          }
        }

        lead.registerId = chosenRegId;
        lead.serial = Number(host.querySelector('#leSerial').value) || getNextSerialForRegister(chosenRegId);
        lead.name = name;
        lead.phone = phone;
        lead.response = host.querySelector('#leResponse').value;
        lead.priority = host.querySelector('#lePriority').value;
        lead.nextDate = host.querySelector('#leNextDate').value;
        lead.nextTime = host.querySelector('#leNextTime').value;
        lead.remarks = host.querySelector('#leRemarks').value.trim();
        lead.dealValue = host.querySelector('#leDeal').value;
        lead.product = host.querySelector('#leProduct').value.trim();
        lead.phonesAlt = host
          .querySelector('#leAltPhones')
          .value.split(',')
          .map((x) => normalizePhone(x))
          .filter(Boolean);
        lead.tags = host
          .querySelector('#leTags')
          .value.split(',')
          .map((x) => x.trim())
          .filter(Boolean);
        lead.address = host.querySelector('#leAddress').value.trim();
        lead.updatedAt = new Date().toISOString();

        host.querySelectorAll('.le-cf').forEach((inp) => {
          lead.customFields[inp.dataset.cfKey] = inp.value;
        });

        await db.put('leads', lead.id, lead);
        for (const att of pendingAttachments) {
          await db.put('attachments', att.id, att);
        }

        await reloadLeads();
        showToast('✅ Lead सुरक्षित सेव हो गई');
        close();
        if (onSaved) onSaved();
      };
    }
  });
}
