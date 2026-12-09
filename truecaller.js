import { db } from '../db.js';
import { state, reloadLeads } from '../state.js';
import { formatPhoneHTML, getWhatsAppUrl } from '../utils/phone.js';
import { todayISO, addDaysISO, QUICK_DATE_PRESETS } from '../utils/date.js';
import { uid, escapeHTML, showModal, showToast } from '../utils/helpers.js';
import { getButtonsForScreen } from '../master/buttons.js';

export function openTruecallerPopup(lead, durationSec = 0, onSaved = null) {
  let chosenOutcome = lead.response || 'Interested';
  const outcomes = getButtonsForScreen('outcome');
  const remarkChips = getButtonsForScreen('remark');
  const suggestion =
    lead.priority === 'Hot'
      ? '💡 Smart Suggestion: Hot Lead है — कल सुबह का फॉलो-अप सेट करें।'
      : '💡 Smart Suggestion: WhatsApp पर ब्रोशर भेजें और Sunday Visit ऑफर करें।';

  showModal({
    title: `✅ कॉल पूरी हुई (${Math.floor(durationSec / 60)}m ${durationSec % 60}s)`,
    bodyHTML: `
      <div class="caller-banner">
        <div>
          <strong>${escapeHTML(lead.name)}</strong>
          <div>${formatPhoneHTML(lead.phone)}</div>
        </div>
        <button type="button" class="btn btn-xs btn-secondary" id="tcFavBtn">${lead.isFavorite ? '⭐ Favorite' : '☆ Favorite'}</button>
      </div>

      <div class="card" style="background:var(--primary-soft); margin-bottom:10px; padding:10px;">
        <strong>${suggestion}</strong>
        <div class="muted">Lifetime Calls: ${Number(lead.callCount || 0) + 1} • Previous: ${escapeHTML(lead.response || 'New')}</div>
      </div>

      <div class="outcome-grid">
        ${outcomes
          .map(
            (o) => `
          <button type="button" class="outcome-btn ${chosenOutcome === o.actionValue ? 'selected' : ''}" data-tcout="${escapeHTML(o.actionValue)}">
            ${escapeHTML(o.labelHindi || o.label)}
          </button>
        `
          )
          .join('')}
      </div>

      <div class="grid-2">
        <div class="form-group">
          <label>Next Date</label>
          <input id="tcNextDate" class="input mono" type="date" value="${lead.nextDate || addDaysISO(1)}" />
        </div>
        <div class="form-group">
          <label>Deal Value (${state.settings?.currency || '₹'})</label>
          <input id="tcDeal" class="input mono" type="number" value="${lead.dealValue || ''}" placeholder="0" />
        </div>
      </div>

      <div class="flex-wrap" style="margin-bottom:8px;">
        ${QUICK_DATE_PRESETS.slice(0, 5)
          .map((q) => `<button type="button" class="btn btn-xs btn-secondary" data-tcqd="${q.getDate()}">${q.labelHindi}</button>`)
          .join('')}
        <button type="button" class="btn btn-xs btn-warning" id="tcRemind15">⏰ Remind 15m</button>
      </div>

      <div class="form-group">
        <label>Auto-Note & Remarks</label>
        <div class="flex-wrap" style="margin-bottom:6px;">
          ${remarkChips
            .map((r) => `<button type="button" class="chip" data-tcrem="${escapeHTML(r.actionValue)}">${escapeHTML(r.labelHindi || r.label)}</button>`)
            .join('')}
        </div>
        <textarea id="tcRemarks" class="textarea">${escapeHTML(lead.remarks || '')}</textarea>
      </div>

      <div class="flex-wrap">
        <a class="btn btn-xs btn-success" href="${getWhatsAppUrl(lead.phone, (state.settings?.tpl1 || '').replace('{name}', lead.name))}" target="_blank">💬 WhatsApp Preview</a>
        <button type="button" class="btn btn-xs btn-secondary" id="tcShareBtn">📤 Share Lead</button>
        <button type="button" class="btn btn-xs btn-danger" id="tcDncBtn">🚫 Do Not Call</button>
      </div>
    `,
    footerHTML: `
      <button type="button" class="btn btn-secondary" id="tcSkip">Skip</button>
      <button type="button" class="btn btn-primary" id="tcSave">💾 Save & Next</button>
    `,
    onMount: (host, close) => {
      host.querySelectorAll('[data-tcout]').forEach((b) => {
        b.onclick = () => {
          host.querySelectorAll('[data-tcout]').forEach((x) => x.classList.remove('selected'));
          b.classList.add('selected');
          chosenOutcome = b.dataset.tcout;
        };
      });

      host.querySelectorAll('[data-tcqd]').forEach((b) => {
        b.onclick = () => {
          host.querySelector('#tcNextDate').value = b.dataset.tcqd;
        };
      });

      host.querySelectorAll('[data-tcrem]').forEach((c) => {
        c.onclick = () => {
          host.querySelector('#tcRemarks').value += ` ${c.dataset.tcrem}`;
        };
      });

      host.querySelector('#tcFavBtn').onclick = () => {
        lead.isFavorite = !lead.isFavorite;
        host.querySelector('#tcFavBtn').textContent = lead.isFavorite ? '⭐ Favorite' : '☆ Favorite';
      };

      host.querySelector('#tcRemind15').onclick = () => {
        showToast('⏰ 15 मिनट का रिमाइंडर सेट किया गया');
        setTimeout(() => {
          if (Notification.permission === 'granted') {
            new Notification('Telecaller Pro Reminder', { body: `${lead.name} (${lead.phone}) को कॉल करें` });
          } else {
            showToast(`⏰ Reminder: ${lead.name} को कॉल करें!`);
          }
        }, 15 * 60 * 1000);
      };

      host.querySelector('#tcDncBtn').onclick = () => {
        chosenOutcome = 'Not Interested';
        host.querySelector('#tcRemarks').value += ' [DO NOT CALL]';
        showToast('Do Not Call चिह्नित');
      };

      host.querySelector('#tcShareBtn').onclick = async () => {
        const text = `Lead: ${lead.name}\nPhone: ${lead.phone}\nStatus: ${chosenOutcome}`;
        if (navigator.share) {
          await navigator.share({ title: lead.name, text });
        } else {
          await navigator.clipboard.writeText(text);
          showToast('Lead विवरण कॉपी हो गया');
        }
      };

      host.querySelector('#tcSkip').onclick = close;

      host.querySelector('#tcSave').onclick = async () => {
        lead.response = chosenOutcome;
        lead.callDate = todayISO();
        lead.nextDate = host.querySelector('#tcNextDate').value;
        lead.dealValue = host.querySelector('#tcDeal').value;
        lead.remarks = host.querySelector('#tcRemarks').value.trim();
        lead.callCount = Number(lead.callCount || 0) + 1;
        lead.updatedAt = new Date().toISOString();

        await db.put('leads', lead.id, lead);
        await db.put('history', uid('hist'), {
          id: uid('hist'),
          leadId: lead.id,
          historyType: 'Call Log',
          at: new Date().toISOString(),
          response: chosenOutcome,
          remarks: lead.remarks,
          callDate: lead.callDate,
          nextDate: lead.nextDate
        });
        await reloadLeads();
        showToast('✅ Post-Call डेटा सेव हो गया');
        close();
        if (onSaved) onSaved();
      };
    }
  });
}
