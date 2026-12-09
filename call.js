import { db } from '../db.js';
import { state, formatLeadSerial, reloadLeads } from '../state.js';
import { formatPhoneHTML, getTelUrl, getWhatsAppUrl } from '../utils/phone.js';
import { todayISO, QUICK_DATE_PRESETS } from '../utils/date.js';
import { uid, escapeHTML, showModal, showToast, playBeep } from '../utils/helpers.js';
import { getButtonsForScreen } from '../master/buttons.js';
import { openTruecallerPopup } from './truecaller.js';
import { renderLeadsView } from './leads.js';

let activeCallTimer = null;
let callSeconds = 0;

export function openCallModal(lead, queue = []) {
  if (activeCallTimer) clearInterval(activeCallTimer);
  callSeconds = 0;
  let selectedOutcome = lead.response || 'Call Later';

  const outcomes = getButtonsForScreen('outcome');
  const remarkChips = getButtonsForScreen('remark');
  const todayCalls = state.leads.filter((l) => l.callDate === todayISO()).length;

  showModal({
    title: `📞 Calling — ${escapeHTML(formatLeadSerial(lead))}`,
    bodyHTML: `
      <div class="caller-banner">
        <div>
          <strong style="font-size:1.15rem;">${escapeHTML(lead.name)}</strong>
          <div>${formatPhoneHTML(lead.phone)}</div>
        </div>
        <div class="call-timer-pill" id="callLiveTimer">00:00</div>
      </div>

      <div class="grid-2" style="margin-bottom:10px;">
        <a class="btn btn-success" id="dialerTriggerBtn" href="${getTelUrl(lead.phone)}">📞 Open Dialer</a>
        <a class="btn btn-secondary" href="${getWhatsAppUrl(lead.phone, (state.settings?.tpl1 || '').replace('{name}', lead.name))}" target="_blank" rel="noopener">💬 WhatsApp</a>
      </div>

      <div class="card" style="margin-bottom:10px; padding:10px;">
        <div class="flex-between">
          <small class="muted">पिछला रिस्पॉन्स: <strong>${escapeHTML(lead.response || 'None')}</strong></small>
          <small class="muted">आज की कॉल्स: <strong>${todayCalls}/${state.settings?.target || 50}</strong></small>
        </div>
        ${lead.remarks ? `<small class="muted">नोट: ${escapeHTML(lead.remarks)}</small>` : ''}
      </div>

      <label style="font-weight:700; font-size:0.85rem;">7 Outcomes चुनें:</label>
      <div class="outcome-grid" id="callOutcomeGrid">
        ${outcomes
          .map(
            (o) => `
          <button type="button" class="outcome-btn ${selectedOutcome === o.actionValue ? 'selected' : ''}" data-out="${escapeHTML(o.actionValue)}">
            <i class="fa-solid ${o.icon}"></i> ${escapeHTML(o.labelHindi || o.label)}
          </button>
        `
          )
          .join('')}
      </div>

      <div class="grid-2">
        <div class="form-group">
          <label>Next Follow-up Date</label>
          <input id="callNextDate" class="input mono" type="date" value="${lead.nextDate || ''}" />
        </div>
        <div class="form-group">
          <label>Next Time</label>
          <input id="callNextTime" class="input mono" type="time" value="${lead.nextTime || ''}" />
        </div>
      </div>

      <div class="flex-wrap" style="margin-bottom:10px;">
        ${QUICK_DATE_PRESETS.slice(0, 7)
          .map((qd) => `<button type="button" class="btn btn-xs btn-secondary" data-cqd="${qd.getDate()}">${qd.labelHindi}</button>`)
          .join('')}
      </div>

      <div class="form-group">
        <div class="flex-between">
          <label>Remarks</label>
          <button type="button" class="btn btn-xs btn-ghost" id="callVoiceBtn">🎤 Voice</button>
        </div>
        <div class="flex-wrap" style="margin-bottom:6px;">
          ${remarkChips
            .map((rc) => `<button type="button" class="chip" data-rchip="${escapeHTML(rc.actionValue)}">${escapeHTML(rc.labelHindi || rc.label)}</button>`)
            .join('')}
        </div>
        <textarea id="callRemarks" class="textarea" placeholder="कॉल का विवरण...">${escapeHTML(lead.remarks || '')}</textarea>
      </div>
    `,
    footerHTML: `
      <button type="button" class="btn btn-warning" id="callMinimizeBtn">⬇ Minimize</button>
      <button type="button" class="btn btn-secondary" id="callSkipBtn">⏭ Skip & Next</button>
      <button type="button" class="btn btn-primary" id="callSaveNextBtn">💾 Save & Next</button>
    `,
    onMount: (host, close) => {
      activeCallTimer = setInterval(() => {
        callSeconds++;
        const mm = String(Math.floor(callSeconds / 60)).padStart(2, '0');
        const ss = String(callSeconds % 60).padStart(2, '0');
        const el = host.querySelector('#callLiveTimer');
        if (el) el.textContent = `${mm}:${ss}`;
      }, 1000);

      // When user returns from native phone dialer, open Truecaller Post-Call Popup
      host.querySelector('#dialerTriggerBtn').onclick = () => {
        const onReturn = () => {
          if (document.visibilityState === 'visible') {
            document.removeEventListener('visibilitychange', onReturn);
            clearInterval(activeCallTimer);
            close();
            openTruecallerPopup(lead, callSeconds, () => renderLeadsView());
          }
        };
        document.addEventListener('visibilitychange', onReturn);
      };

      host.querySelectorAll('[data-out]').forEach((b) => {
        b.onclick = () => {
          host.querySelectorAll('[data-out]').forEach((x) => x.classList.remove('selected'));
          b.classList.add('selected');
          selectedOutcome = b.dataset.out;
        };
      });

      host.querySelectorAll('[data-cqd]').forEach((b) => {
        b.onclick = () => {
          host.querySelector('#callNextDate').value = b.dataset.cqd;
        };
      });

      host.querySelectorAll('[data-rchip]').forEach((c) => {
        c.onclick = () => {
          const box = host.querySelector('#callRemarks');
          box.value = `${box.value} ${c.dataset.rchip}`.trim();
        };
      });

      host.querySelector('#callVoiceBtn').onclick = () => {
        const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (!SR) return showToast('Voice Note सपोर्ट नहीं है');
        const rec = new SR();
        rec.lang = 'hi-IN';
        rec.onresult = (ev) => {
          host.querySelector('#callRemarks').value += ` ${ev.results[0][0].transcript}`;
        };
        rec.start();
        showToast('🎙 बोलिए...');
      };

      host.querySelector('#callMinimizeBtn').onclick = () => {
        clearInterval(activeCallTimer);
        close();
        createFloatingBubble(lead, callSeconds, queue);
      };

      const goNextInQueue = () => {
        if (!queue.length) return;
        const idx = queue.findIndex((x) => x.id === lead.id);
        if (idx >= 0 && idx + 1 < queue.length) {
          openCallModal(queue[idx + 1], queue);
        } else {
          showToast('🎉 कॉल लिस्ट पूरी हुई!');
        }
      };

      host.querySelector('#callSkipBtn').onclick = () => {
        clearInterval(activeCallTimer);
        close();
        goNextInQueue();
      };

      host.querySelector('#callSaveNextBtn').onclick = async () => {
        clearInterval(activeCallTimer);
        const remarks = host.querySelector('#callRemarks').value.trim();
        const nextDate = host.querySelector('#callNextDate').value;
        const nextTime = host.querySelector('#callNextTime').value;

        lead.response = selectedOutcome;
        lead.callDate = todayISO();
        lead.nextDate = nextDate;
        lead.nextTime = nextTime;
        lead.remarks = remarks;
        lead.callCount = Number(lead.callCount || 0) + 1;
        lead.updatedAt = new Date().toISOString();

        await db.put('leads', lead.id, lead);
        await db.put('history', uid('hist'), {
          id: uid('hist'),
          leadId: lead.id,
          historyType: 'Call Log',
          at: new Date().toISOString(),
          response: selectedOutcome,
          remarks,
          callDate: lead.callDate,
          nextDate
        });

        removeFloatingBubble(lead.id);
        await reloadLeads();
        playBeep(740, 0.12);
        showToast('✅ कॉल रिस्पॉन्स सेव हुआ');
        close();
        renderLeadsView();
        goNextInQueue();
      };
    }
  });
}

export function createFloatingBubble(lead, initialSec = 0, queue = []) {
  const host = document.getElementById('floatingBubblesContainer');
  if (state.floatingCalls.some((f) => f.lead.id === lead.id)) return;
  if (state.floatingCalls.length >= 5) {
    showToast('अधिकतम 5 Floating Bubbles ही रख सकते हैं');
    return;
  }

  const entry = { lead, sec: initialSec, queue };
  state.floatingCalls.push(entry);

  const bubble = document.createElement('div');
  bubble.className = 'floating-bubble';
  bubble.id = `bubble_${lead.id}`;
  bubble.style.right = '16px';
  bubble.style.bottom = `${145 + state.floatingCalls.length * 62}px`;
  bubble.innerHTML = `
    <i class="fa-solid fa-phone-volume"></i>
    <div>
      <strong>${escapeHTML(lead.name)}</strong>
      <div style="font-size:0.74rem;">Response बाकी • <span class="b-time">00:00</span></div>
    </div>
  `;

  const timer = setInterval(() => {
    entry.sec++;
    const mm = String(Math.floor(entry.sec / 60)).padStart(2, '0');
    const ss = String(entry.sec % 60).padStart(2, '0');
    const tEl = bubble.querySelector('.b-time');
    if (tEl) tEl.textContent = `${mm}:${ss}`;
  }, 1000);
  entry.timer = timer;

  // Draggable touch/mouse
  let dragging = false;
  let moved = false;
  const onMove = (clientX, clientY) => {
    if (!dragging) return;
    moved = true;
    bubble.style.left = `${Math.max(8, Math.min(window.innerWidth - 180, clientX - 80))}px`;
    bubble.style.top = `${Math.max(60, Math.min(window.innerHeight - 120, clientY - 24))}px`;
    bubble.style.right = 'auto';
    bubble.style.bottom = 'auto';
  };

  bubble.addEventListener('mousedown', () => { dragging = true; moved = false; });
  window.addEventListener('mousemove', (e) => onMove(e.clientX, e.clientY));
  window.addEventListener('mouseup', () => { dragging = false; });

  bubble.addEventListener('touchstart', () => { dragging = true; moved = false; }, { passive: true });
  bubble.addEventListener('touchmove', (e) => {
    if (e.touches[0]) onMove(e.touches[0].clientX, e.touches[0].clientY);
  }, { passive: true });
  bubble.addEventListener('touchend', () => { dragging = false; });

  bubble.addEventListener('click', () => {
    if (moved) return;
    removeFloatingBubble(lead.id);
    openCallModal(lead, queue);
  });

  host.appendChild(bubble);
}

export function removeFloatingBubble(leadId) {
  const idx = state.floatingCalls.findIndex((f) => f.lead.id === leadId);
  if (idx >= 0) {
    clearInterval(state.floatingCalls[idx].timer);
    state.floatingCalls.splice(idx, 1);
  }
  const el = document.getElementById(`bubble_${leadId}`);
  if (el) el.remove();
}
