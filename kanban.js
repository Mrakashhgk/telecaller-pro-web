import { db } from '../db.js';
import { state, formatLeadSerial, reloadLeads } from '../state.js';
import { formatPhoneHTML } from '../utils/phone.js';
import { formatDisplayDate } from '../utils/date.js';
import { escapeHTML, showToast } from '../utils/helpers.js';
import { openCallModal } from './call.js';

const COLUMNS = ['Pending', 'Interested', 'Call Later', 'Converted', 'Not Interested'];

export function renderKanbanView() {
  const container = document.getElementById('view-kanban');
  const regLeads = state.leads.filter((l) => l.registerId === state.activeRegisterId);

  container.innerHTML = `
    <div class="flex-between" style="margin-bottom:12px;">
      <h2>📊 Kanban Pipeline</h2>
      <span class="muted">कार्ड खींचकर (Drag & Drop) स्टेज बदलें</span>
    </div>
    <div class="kanban-board">
      ${COLUMNS.map((col) => {
        const items = regLeads.filter((l) => {
          if (col === 'Pending') return !l.response || l.response === 'Pending' || l.response === 'No Answer' || l.response === 'Busy';
          if (col === 'Interested') return l.response === 'Interested' || l.response === 'Sunday Visit';
          return l.response === col;
        });

        return `
          <div class="kanban-col" data-kcol="${col}">
            <div class="flex-between" style="margin-bottom:10px;">
              <strong>${col}</strong>
              <span class="badge">${items.length}</span>
            </div>
            <div class="kanban-dropzone">
              ${items
                .map(
                  (lead) => `
                <div class="kanban-card" draggable="true" data-klead="${lead.id}">
                  <div class="flex-between">
                    <span class="mono" style="font-size:0.78rem; color:var(--primary); font-weight:700;">${formatLeadSerial(lead)}</span>
                    <button type="button" class="btn btn-xs btn-success" data-kcall="${lead.id}">📞</button>
                  </div>
                  <strong>${escapeHTML(lead.name)}</strong>
                  <div>${formatPhoneHTML(lead.phone)}</div>
                  <small class="muted">Next: ${formatDisplayDate(lead.nextDate)}</small>
                </div>
              `
                )
                .join('')}
            </div>
          </div>
        `;
      }).join('')}
    </div>
  `;

  let draggedId = null;
  container.querySelectorAll('.kanban-card').forEach((card) => {
    card.addEventListener('dragstart', () => {
      draggedId = card.dataset.klead;
    });
  });

  container.querySelectorAll('.kanban-col').forEach((colEl) => {
    colEl.addEventListener('dragover', (e) => e.preventDefault());
    colEl.addEventListener('drop', async (e) => {
      e.preventDefault();
      if (!draggedId) return;
      const lead = state.leads.find((l) => l.id === draggedId);
      if (lead) {
        lead.response = colEl.dataset.kcol;
        lead.updatedAt = new Date().toISOString();
        await db.put('leads', lead.id, lead);
        await reloadLeads();
        showToast(`Status बदला गया: ${lead.response}`);
        renderKanbanView();
      }
    });
  });

  container.querySelectorAll('[data-kcall]').forEach((btn) => {
    btn.onclick = () => {
      const lead = state.leads.find((l) => l.id === btn.dataset.kcall);
      if (lead) openCallModal(lead);
    };
  });
}
