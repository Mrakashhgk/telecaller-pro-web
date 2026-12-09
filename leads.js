import { db } from '../db.js';
import { state, formatLeadSerial, reloadLeads } from '../state.js';
import { formatPhoneHTML, getTelUrl, getWhatsAppUrl } from '../utils/phone.js';
import { todayISO, isSundayDate, isOverdue, formatDisplayDate } from '../utils/date.js';
import { computeSmartScore } from '../utils/score.js';
import { escapeHTML, showModal, showToast, attachLongPress } from '../utils/helpers.js';
import { getButtonsForScreen, bindDynamicButton, openButtonEditor } from '../master/buttons.js';
import { openLeadEditModal } from './leadEdit.js';
import { openCallModal } from './call.js';

export function renderLeadsView() {
  const container = document.getElementById('view-leads');
  const today = todayISO();
  const regLeads = state.leads.filter((l) => l.registerId === state.activeRegisterId);

  // 6 Stats
  const total = regLeads.length;
  const picked = regLeads.filter((l) => ['Interested', 'Sunday Visit', 'Call Later', 'Converted', 'Not Interested'].includes(l.response)).length;
  const notPicked = regLeads.filter((l) => ['No Answer', 'Busy'].includes(l.response)).length;
  const unreachable = regLeads.filter((l) => (l.response || '').toLowerCase().includes('unreachable')).length;
  const sundayLeads = regLeads.filter((l) => isSundayDate(l.nextDate) || (l.response || '').includes('Sunday'));
  const converted = regLeads.filter((l) => l.response === 'Converted').length;

  // Today Strip
  const todayCalls = regLeads.filter((l) => l.callDate === today).length;
  const todayDue = regLeads.filter((l) => l.nextDate === today).length;
  const overdueCount = regLeads.filter((l) => isOverdue(l.nextDate) && l.response !== 'Converted').length;
  const target = state.settings?.target || 50;

  // Sunday 3 sub-categories
  const origSunday = sundayLeads.filter((l) => l.response === 'Sunday Visit').length;
  const posSunday = sundayLeads.filter((l) => l.response === 'Interested').length;
  const sunNotPicked = sundayLeads.filter((l) => ['No Answer', 'Busy'].includes(l.response)).length;

  const filterChips = getButtonsForScreen('filter');
  const filtered = applyLeadFilters(regLeads);

  container.innerHTML = `
    <!-- 6 Stats Cards -->
    <div class="stats-grid-6">
      <div class="stat-card" data-stat-filter="all">
        <div class="stat-val">${total}</div>
        <div class="stat-lbl">📋 Total</div>
      </div>
      <div class="stat-card" data-stat-filter="picked">
        <div class="stat-val" style="color:var(--success)">${picked}</div>
        <div class="stat-lbl">📞 Picked</div>
      </div>
      <div class="stat-card" data-stat-filter="not_picked">
        <div class="stat-val" style="color:var(--warning)">${notPicked}</div>
        <div class="stat-lbl">📵 Not Picked</div>
      </div>
      <div class="stat-card" data-stat-filter="unreachable">
        <div class="stat-val" style="color:var(--text-muted)">${unreachable}</div>
        <div class="stat-lbl">🚫 Unreachable</div>
      </div>
      <div class="stat-card" data-stat-filter="sunday">
        <div class="stat-val" style="color:var(--danger)">${sundayLeads.length}</div>
        <div class="stat-lbl">🔴 Sunday</div>
      </div>
      <div class="stat-card" data-stat-filter="converted">
        <div class="stat-val" style="color:var(--secondary)">${converted}</div>
        <div class="stat-lbl">🏆 Converted</div>
      </div>
    </div>

    <!-- Today Dashboard Strip -->
    <div class="today-strip">
      <div class="today-strip-item" data-strip="called_today">
        <strong>${todayCalls} / ${target}</strong>
        <span>आज की कॉल</span>
      </div>
      <div class="today-strip-item" data-strip="due_today">
        <strong>${todayDue}</strong>
        <span>आज फॉलो-अप</span>
      </div>
      <div class="today-strip-item" data-strip="overdue">
        <strong>${overdueCount}</strong>
        <span>ओवरड्यू</span>
      </div>
      <div class="today-strip-item" data-strip="converted">
        <strong>${converted}</strong>
        <span>कन्वर्टेड</span>
      </div>
    </div>

    <!-- Sunday Section -->
    <div class="sunday-box">
      <div class="flex-between">
        <strong>🔴 Sunday Special (${sundayLeads.length})</strong>
        <button type="button" class="btn btn-xs btn-danger" id="startSundayDialBtn">▶ Sunday Calling</button>
      </div>
      <div class="sunday-pills">
        <button type="button" class="chip ${state.filters.sundaySub === 'orig' ? 'active' : ''}" data-sun-sub="orig">Original Sunday (${origSunday})</button>
        <button type="button" class="chip ${state.filters.sundaySub === 'pos' ? 'active' : ''}" data-sun-sub="pos">Positive Sunday (${posSunday})</button>
        <button type="button" class="chip ${state.filters.sundaySub === 'np' ? 'active' : ''}" data-sun-sub="np">Sunday Not Picked (${sunNotPicked})</button>
      </div>
    </div>

    <!-- Search & Sort -->
    <div class="search-toolbar">
      <div class="search-box">
        <i class="fa-solid fa-magnifying-glass"></i>
        <input id="leadSearchInput" class="input" placeholder="नाम, Serial (A1), आखिरी 4 अंक, तारीख, Response खोजें..." value="${escapeHTML(state.filters.search)}" />
      </div>
      <select id="leadSortSelect" class="select" style="width:auto; min-width:145px;">
        <option value="serial" ${state.filters.sortBy === 'serial' ? 'selected' : ''}>Sort: Serial</option>
        <option value="nextDate" ${state.filters.sortBy === 'nextDate' ? 'selected' : ''}>Sort: Call Date</option>
        <option value="score" ${state.filters.sortBy === 'score' ? 'selected' : ''}>Sort: Smart Score</option>
        <option value="dealValue" ${state.filters.sortBy === 'dealValue' ? 'selected' : ''}>Sort: Deal Value</option>
        <option value="callDate" ${state.filters.sortBy === 'callDate' ? 'selected' : ''}>Sort: Last Contact</option>
      </select>
    </div>

    <!-- Filter Chips (Dynamic Master Rule) -->
    <div class="filter-strip" id="leadFilterStrip">
      ${filterChips
        .map(
          (fc) => `
        <button type="button" class="chip ${state.filters.chip === fc.actionValue ? 'active' : ''}" data-chip-id="${fc.id}" data-filter-val="${fc.actionValue}">
          <i class="fa-solid ${fc.icon}"></i> ${escapeHTML(fc.labelHindi || fc.label)}
        </button>
      `
        )
        .join('')}
      <button type="button" class="chip" id="addFilterChipBtn">＋ Filter</button>
    </div>

    <!-- Bulk Actions Bar -->
    <div id="bulkActionBar" class="bulk-bar ${state.selectedLeadIds.size ? '' : 'hidden'}">
      <span><strong>${state.selectedLeadIds.size}</strong> चयनित</span>
      <div class="flex-wrap">
        <button type="button" class="btn btn-xs btn-secondary" id="bulkSelectAllBtn">Select All</button>
        <button type="button" class="btn btn-xs btn-danger" id="bulkDeleteBtn">🗑 Delete Selected</button>
        <button type="button" class="btn btn-xs btn-ghost" style="color:#fff" id="bulkClearBtn">✕</button>
      </div>
    </div>

    <!-- Leads Table or Empty State -->
    ${
      filtered.length === 0
        ? renderEmptyState(regLeads.length === 0)
        : renderLeadsTable(filtered, today)
    }
  `;

  bindLeadsEvents(container, filtered);
}

function applyLeadFilters(leads) {
  const q = state.filters.search.trim().toLowerCase();
  const chip = state.filters.chip;
  const today = todayISO();

  let list = leads.filter((l) => {
    if (chip === 'sunday' && !(isSundayDate(l.nextDate) || (l.response || '').includes('Sunday'))) return false;
    if (chip === 'picked' && !['Interested', 'Sunday Visit', 'Call Later', 'Converted', 'Not Interested'].includes(l.response)) return false;
    if (chip === 'not_picked' && !['No Answer', 'Busy'].includes(l.response)) return false;
    if (chip === 'positive' && !['Interested', 'Sunday Visit', 'Converted'].includes(l.response)) return false;
    if (chip === 'pending' && l.response && l.response !== 'Pending') return false;
    if (chip === 'overdue' && !(isOverdue(l.nextDate) && l.response !== 'Converted')) return false;
    if (chip === 'converted' && l.response !== 'Converted') return false;
    if (chip === 'called_today' && l.callDate !== today) return false;
    if (chip === 'due_today' && l.nextDate !== today) return false;

    if (state.filters.sundaySub === 'orig' && l.response !== 'Sunday Visit') return false;
    if (state.filters.sundaySub === 'pos' && !(isSundayDate(l.nextDate) && l.response === 'Interested')) return false;
    if (state.filters.sundaySub === 'np' && !(isSundayDate(l.nextDate) && ['No Answer', 'Busy'].includes(l.response))) return false;

    if (q) {
      const ser = formatLeadSerial(l).toLowerCase();
      const hay = `${ser} ${l.name} ${l.phone} ${l.response} ${l.callDate} ${l.nextDate} ${l.remarks}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const sortBy = state.filters.sortBy;
  list.sort((a, b) => {
    if (sortBy === 'score') return computeSmartScore(b) - computeSmartScore(a);
    if (sortBy === 'dealValue') return Number(b.dealValue || 0) - Number(a.dealValue || 0);
    if (sortBy === 'nextDate') return (a.nextDate || '9999').localeCompare(b.nextDate || '9999');
    if (sortBy === 'callDate') return (b.callDate || '').localeCompare(a.callDate || '');
    return Number(a.serial) - Number(b.serial);
  });

  return list;
}

function renderEmptyState(isCompletelyEmpty) {
  if (!isCompletelyEmpty) {
    return `<div class="card" style="text-align:center; padding:32px;">
      <p style="font-size:2rem;">🔍</p>
      <h3>कोई लीड नहीं मिली</h3>
      <p class="muted">फ़िल्टर या खोज बदलकर देखें।</p>
    </div>`;
  }
  return `
    <div class="card" style="text-align:center; padding:28px 16px;">
      <div style="font-size:2.4rem; margin-bottom:8px;">🚀</div>
      <h3>इस Register में अभी कोई Lead नहीं है</h3>
      <p class="muted" style="margin-bottom:16px;">3 आसान स्टेप्स में शुरुआत करें:</p>
      <div class="grid-3" style="text-align:left; max-width:640px; margin:0 auto;">
        <div class="card"><strong>1. Lead जोड़ें</strong><p class="muted">नीचे "＋ New Lead" दबाएँ या Excel इम्पोर्ट करें।</p></div>
        <div class="card"><strong>2. कॉल करें</strong><p class="muted">📞 बटन दबाकर सीधे डायलर से कॉल करें।</p></div>
        <div class="card"><strong>3. रिस्पॉन्स सेव</strong><p class="muted">कॉल के बाद Outcome और अगली तारीख सेट करें।</p></div>
      </div>
    </div>
  `;
}

function renderLeadsTable(leads, today) {
  return `
    <div class="leads-table-wrap">
      <table class="leads-table">
        <thead>
          <tr>
            <th><input type="checkbox" id="selectAllCheckbox" aria-label="Select All" /></th>
            <th>Serial</th>
            <th>Client + Priority</th>
            <th>Phone</th>
            <th>Telecaller</th>
            <th>Calling Date</th>
            <th>Next / Retry</th>
            <th>Response</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          ${leads
            .map((lead) => {
              const isSun = isSundayDate(lead.nextDate) || (lead.response || '').includes('Sunday');
              const isTod = lead.nextDate === today;
              const isOvd = isOverdue(lead.nextDate) && lead.response !== 'Converted';
              const rowCls = [
                'lead-row',
                isSun ? 'row-sunday' : '',
                isTod ? 'row-today' : '',
                isOvd ? 'row-overdue' : ''
              ]
                .filter(Boolean)
                .join(' ');
              const score = computeSmartScore(lead);
              const checked = state.selectedLeadIds.has(lead.id) ? 'checked' : '';

              return `
                <tr class="${rowCls}" data-lead-id="${lead.id}" draggable="true">
                  <td onclick="event.stopPropagation()">
                    <input type="checkbox" class="lead-chk" data-id="${lead.id}" ${checked} />
                  </td>
                  <td class="mono"><strong>${escapeHTML(formatLeadSerial(lead))}</strong></td>
                  <td>
                    <span class="priority-dot prio-${lead.priority || 'Warm'}"></span>
                    <strong>${escapeHTML(lead.name)}</strong>
                    ${lead.isFavorite ? '⭐' : ''}
                    <div class="muted" style="font-size:0.75rem;">Score: ${score}/100 ${lead.dealValue ? `• ${state.settings?.currency || '₹'}${lead.dealValue}` : ''}</div>
                  </td>
                  <td>${formatPhoneHTML(lead.phone)}</td>
                  <td>${escapeHTML(lead.telecaller || state.settings?.userName || '-')}</td>
                  <td class="mono">${formatDisplayDate(lead.callDate)}</td>
                  <td class="mono">
                    ${formatDisplayDate(lead.nextDate)}
                    ${lead.nextTime ? `<small class="muted">${lead.nextTime}</small>` : ''}
                  </td>
                  <td><span class="badge">${escapeHTML(lead.response || 'Pending')}</span></td>
                  <td onclick="event.stopPropagation()">
                    <div class="flex-wrap">
                      <button type="button" class="btn btn-xs btn-success" data-act-call="${lead.id}" title="Call">📞</button>
                      <a class="btn btn-xs btn-secondary" href="${getWhatsAppUrl(lead.phone)}" target="_blank" rel="noopener" title="WhatsApp">💬</a>
                      <button type="button" class="btn btn-xs btn-ghost" data-act-edit="${lead.id}" title="Edit">✏️</button>
                    </div>
                  </td>
                </tr>
              `;
            })
            .join('')}
        </tbody>
      </table>
    </div>
  `;
}

function bindLeadsEvents(container, filteredLeads) {
  container.querySelectorAll('[data-stat-filter]').forEach((card) => {
    card.onclick = () => {
      state.filters.chip = card.dataset.statFilter;
      state.filters.sundaySub = 'all';
      renderLeadsView();
    };
  });

  container.querySelectorAll('[data-strip]').forEach((item) => {
    item.onclick = () => {
      state.filters.chip = item.dataset.strip;
      renderLeadsView();
    };
  });

  container.querySelectorAll('[data-sun-sub]').forEach((btn) => {
    btn.onclick = () => {
      const sub = btn.dataset.sunSub;
      state.filters.sundaySub = state.filters.sundaySub === sub ? 'all' : sub;
      renderLeadsView();
    };
  });

  const startSunBtn = container.querySelector('#startSundayDialBtn');
  if (startSunBtn) {
    startSunBtn.onclick = () => {
      const sunList = filteredLeads.filter((l) => isSundayDate(l.nextDate) || (l.response || '').includes('Sunday'));
      if (!sunList.length) return showToast('Sunday की कोई लीड नहीं है');
      openCallModal(sunList[0], sunList);
    };
  }

  const searchInput = container.querySelector('#leadSearchInput');
  if (searchInput) {
    searchInput.oninput = (e) => {
      state.filters.search = e.target.value;
      renderLeadsView();
      const inp = document.getElementById('leadSearchInput');
      if (inp) {
        inp.focus();
        inp.setSelectionRange(inp.value.length, inp.value.length);
      }
    };
  }

  const sortSel = container.querySelector('#leadSortSelect');
  if (sortSel) {
    sortSel.onchange = (e) => {
      state.filters.sortBy = e.target.value;
      renderLeadsView();
    };
  }

  container.querySelectorAll('[data-filter-val]').forEach((chipEl) => {
    chipEl.onclick = () => {
      state.filters.chip = chipEl.dataset.filterVal;
      state.filters.sundaySub = 'all';
      renderLeadsView();
    };
    const btnObj = state.buttons.find((b) => b.id === chipEl.dataset.chipId);
    if (btnObj) bindDynamicButton(chipEl, btnObj, renderLeadsView);
  });

  const addFlt = container.querySelector('#addFilterChipBtn');
  if (addFlt) addFlt.onclick = () => openButtonEditor(null, 'filter', renderLeadsView);

  // Checkboxes
  const selAll = container.querySelector('#selectAllCheckbox');
  if (selAll) {
    selAll.onchange = (e) => {
      if (e.target.checked) filteredLeads.forEach((l) => state.selectedLeadIds.add(l.id));
      else state.selectedLeadIds.clear();
      renderLeadsView();
    };
  }

  container.querySelectorAll('.lead-chk').forEach((chk) => {
    chk.onchange = () => {
      if (chk.checked) state.selectedLeadIds.add(chk.dataset.id);
      else state.selectedLeadIds.delete(chk.dataset.id);
      renderLeadsView();
    };
  });

  const bulkDel = container.querySelector('#bulkDeleteBtn');
  if (bulkDel) {
    bulkDel.onclick = async () => {
      for (const id of state.selectedLeadIds) {
        await moveLeadToTrash(id);
      }
      state.selectedLeadIds.clear();
      await reloadLeads();
      showToast('चयनित लीड्स Trash में भेजी गईं');
      renderLeadsView();
    };
  }

  const bulkClr = container.querySelector('#bulkClearBtn');
  if (bulkClr) {
    bulkClr.onclick = () => {
      state.selectedLeadIds.clear();
      renderLeadsView();
    };
  }

  // Row Actions & Preview
  container.querySelectorAll('[data-act-call]').forEach((b) => {
    b.onclick = () => {
      const lead = state.leads.find((l) => l.id === b.dataset.actCall);
      if (lead) openCallModal(lead, filteredLeads);
    };
  });

  container.querySelectorAll('[data-act-edit]').forEach((b) => {
    b.onclick = () => {
      const lead = state.leads.find((l) => l.id === b.dataset.actEdit);
      if (lead) openLeadEditModal(lead, renderLeadsView);
    };
  });

  container.querySelectorAll('.lead-row').forEach((row) => {
    const id = row.dataset.leadId;
    row.onclick = () => {
      const lead = state.leads.find((l) => l.id === id);
      if (lead) openQuickPreview(lead);
    };
    attachLongPress(row, () => {
      const lead = state.leads.find((l) => l.id === id);
      if (lead) openLeadEditModal(lead, renderLeadsView);
    });
  });
}

function openQuickPreview(lead) {
  showModal({
    title: `${formatLeadSerial(lead)} — ${escapeHTML(lead.name)}`,
    bodyHTML: `
      <p><strong>Phone:</strong> ${formatPhoneHTML(lead.phone)}</p>
      <p><strong>Response:</strong> <span class="badge">${escapeHTML(lead.response || 'Pending')}</span></p>
      <p><strong>Next Follow-up:</strong> ${formatDisplayDate(lead.nextDate)} ${lead.nextTime || ''}</p>
      <p><strong>Remarks:</strong> ${escapeHTML(lead.remarks || '-')}</p>
      ${lead.address ? `<p><strong>Address:</strong> <a href="https://maps.google.com/?q=${encodeURIComponent(lead.address)}" target="_blank">${escapeHTML(lead.address)}</a></p>` : ''}
    `,
    footerHTML: `
      <a class="btn btn-success" href="${getTelUrl(lead.phone)}" id="qpCallBtn">📞 Call Now</a>
      <button type="button" class="btn btn-primary" id="qpModalCallBtn">🎙 In-App Call</button>
      <button type="button" class="btn btn-secondary" id="qpEditBtn">✏️ Edit</button>
    `,
    onMount: (host, close) => {
      host.querySelector('#qpModalCallBtn').onclick = () => {
        close();
        openCallModal(lead);
      };
      host.querySelector('#qpEditBtn').onclick = () => {
        close();
        openLeadEditModal(lead, renderLeadsView);
      };
    }
  });
}

export async function moveLeadToTrash(leadId) {
  const lead = await db.getById('leads', leadId);
  if (!lead) return;
  await db.put('trash', lead.id, {
    id: lead.id,
    leadJson: JSON.stringify(lead),
    deletedAt: new Date().toISOString()
  });
  await db.remove('leads', leadId);
}
