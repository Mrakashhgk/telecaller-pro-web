import { state, formatLeadSerial } from '../state.js';
import { toISODate, todayISO } from '../utils/date.js';
import { escapeHTML } from '../utils/helpers.js';
import { openCallModal } from './call.js';

let calDate = new Date();
let calMode = 'month';

export function renderCalendarView() {
  const container = document.getElementById('view-calendar');
  const regLeads = state.leads.filter((l) => l.registerId === state.activeRegisterId);
  const year = calDate.getFullYear();
  const month = calDate.getMonth();
  const monthName = calDate.toLocaleString('en-IN', { month: 'long', year: 'numeric' });

  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  let cellsHTML = '';
  for (let i = 0; i < firstDay; i++) {
    cellsHTML += `<div class="cal-cell" style="opacity:0.35;"></div>`;
  }
  for (let d = 1; d <= daysInMonth; d++) {
    const iso = toISODate(new Date(year, month, d));
    const isSun = new Date(year, month, d).getDay() === 0;
    const isTod = iso === todayISO();
    const dayLeads = regLeads.filter((l) => l.nextDate === iso);

    cellsHTML += `
      <div class="cal-cell ${isSun ? 'sun' : ''}" style="${isTod ? 'border:2px solid var(--primary);' : ''}" data-cdate="${iso}">
        <div class="flex-between">
          <strong class="mono">${d}</strong>
          ${dayLeads.length ? `<span class="badge">${dayLeads.length}</span>` : ''}
        </div>
        ${dayLeads
          .slice(0, 3)
          .map((l) => `<div class="cal-chip">${escapeHTML(formatLeadSerial(l))} ${escapeHTML(l.name)}</div>`)
          .join('')}
        ${dayLeads.length > 3 ? `<small class="muted">+${dayLeads.length - 3} more</small>` : ''}
      </div>
    `;
  }

  container.innerHTML = `
    <div class="flex-between" style="margin-bottom:12px; flex-wrap:wrap;">
      <h2>📅 Follow-up Calendar</h2>
      <div class="flex-wrap">
        <button type="button" class="btn btn-sm btn-secondary" id="calPrevBtn">◀</button>
        <strong style="padding:8px 12px;">${monthName}</strong>
        <button type="button" class="btn btn-sm btn-secondary" id="calNextBtn">▶</button>
        <select id="calModeSel" class="select" style="width:auto;">
          <option value="month" ${calMode === 'month' ? 'selected' : ''}>Month View</option>
          <option value="day" ${calMode === 'day' ? 'selected' : ''}>Day Agenda</option>
        </select>
      </div>
    </div>

    ${
      calMode === 'month'
        ? `
      <div class="cal-grid">
        ${days.map((dn, idx) => `<div class="cal-head ${idx === 0 ? 'sun' : ''}">${dn}</div>`).join('')}
        ${cellsHTML}
      </div>
    `
        : renderDayAgenda(regLeads, toISODate(calDate))
    }
  `;

  container.querySelector('#calPrevBtn').onclick = () => {
    calDate.setMonth(calDate.getMonth() - 1);
    renderCalendarView();
  };
  container.querySelector('#calNextBtn').onclick = () => {
    calDate.setMonth(calDate.getMonth() + 1);
    renderCalendarView();
  };
  container.querySelector('#calModeSel').onchange = (e) => {
    calMode = e.target.value;
    renderCalendarView();
  };

  container.querySelectorAll('[data-cdate]').forEach((cell) => {
    cell.onclick = () => {
      calDate = new Date(`${cell.dataset.cdate}T00:00:00`);
      calMode = 'day';
      renderCalendarView();
    };
  });

  container.querySelectorAll('[data-agcall]').forEach((btn) => {
    btn.onclick = () => {
      const lead = state.leads.find((l) => l.id === btn.dataset.agcall);
      if (lead) openCallModal(lead);
    };
  });
}

function renderDayAgenda(leads, iso) {
  const list = leads.filter((l) => l.nextDate === iso);
  return `
    <div class="card">
      <h3>📆 ${iso} के फॉलो-अप्स (${list.length})</h3>
      ${
        list.length
          ? list
              .map(
                (l) => `
            <div class="flex-between" style="padding:10px 0; border-bottom:1px solid var(--border);">
              <div>
                <strong>${escapeHTML(formatLeadSerial(l))} — ${escapeHTML(l.name)}</strong>
                <div class="muted">${l.phone} • ${escapeHTML(l.response)}</div>
              </div>
              <button type="button" class="btn btn-sm btn-success" data-agcall="${l.id}">📞 Call</button>
            </div>
          `
              )
              .join('')
          : '<p class="muted" style="margin-top:10px;">इस दिन कोई फॉलो-अप निर्धारित नहीं है।</p>'
      }
    </div>
  `;
}
