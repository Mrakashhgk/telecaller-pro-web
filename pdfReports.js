import { state, formatLeadSerial } from '../state.js';
import { todayISO, addDaysISO, isSundayDate, isOverdue } from '../utils/date.js';
import { computeSmartScore } from '../utils/score.js';
import { showToast } from '../utils/helpers.js';

const PDF_TYPES = [
  { id: 1, cat: '🔴 SUNDAY SPECIAL', title: 'Sunday Response — This Week' },
  { id: 2, cat: '🔴 SUNDAY SPECIAL', title: 'Sunday Response — This Sunday' },
  { id: 3, cat: '🔴 SUNDAY SPECIAL', title: 'Sunday Trend — Last 4 Weeks' },
  { id: 4, cat: '📊 DAILY/WEEKLY/MONTHLY', title: 'Aaj Ka Report' },
  { id: 5, cat: '📊 DAILY/WEEKLY/MONTHLY', title: 'This Week Summary' },
  { id: 6, cat: '📊 DAILY/WEEKLY/MONTHLY', title: 'This Month Summary' },
  { id: 7, cat: '📊 DAILY/WEEKLY/MONTHLY', title: 'Custom Date Range' },
  { id: 8, cat: '💼 BUSINESS', title: 'Converted Clients' },
  { id: 9, cat: '💼 BUSINESS', title: 'Interested Clients' },
  { id: 10, cat: '💼 BUSINESS', title: 'Not Picked Clients' },
  { id: 11, cat: '💼 BUSINESS', title: 'Overdue Follow-ups' },
  { id: 12, cat: '💼 BUSINESS', title: 'Pending Follow-ups' },
  { id: 13, cat: '📓 REGISTER/CLIENT', title: 'Register-wise Report' },
  { id: 14, cat: '📓 REGISTER/CLIENT', title: 'Single Client Full Profile' },
  { id: 15, cat: '📓 REGISTER/CLIENT', title: 'Top 10 Clients' },
  { id: 16, cat: '📓 REGISTER/CLIENT', title: 'Top Deals' },
  { id: 17, cat: '🎨 EXTRA', title: 'Quotation / Estimate' },
  { id: 18, cat: '🎨 EXTRA', title: 'Product-wise Report' }
];

export function renderPdfReportsSubpage() {
  const container = document.getElementById('view-subpage');
  container.innerHTML = `
    <div class="flex-between" style="margin-bottom:12px;">
      <h2>📄 PDF Reports (18 Templates)</h2>
      <button type="button" class="btn btn-sm btn-secondary" id="backFromPdfBtn">← Back</button>
    </div>
    <div class="pdf-grid">
      ${PDF_TYPES.map(
        (p) => `
        <div class="pdf-card">
          <div>
            <small class="muted">${p.cat}</small>
            <h4>${p.id}. ${p.title}</h4>
          </div>
          <button type="button" class="btn btn-sm btn-primary" data-gen-pdf="${p.id}">📥 Generate PDF</button>
        </div>
      `
      ).join('')}
    </div>
  `;

  container.querySelector('#backFromPdfBtn').onclick = () => {
    window.dispatchEvent(new CustomEvent('tcl:navigate', { detail: 'leads' }));
  };

  container.querySelectorAll('[data-gen-pdf]').forEach((btn) => {
    btn.onclick = () => generatePdfById(Number(btn.dataset.genPdf));
  });
}

function generatePdfById(id) {
  if (!window.jspdf) return showToast('jsPDF लोड हो रहा है...');
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF();
  const today = todayISO();
  const regLeads = state.leads.filter((l) => l.registerId === state.activeRegisterId);
  const spec = PDF_TYPES.find((p) => p.id === id);

  let rowsSource = regLeads;
  if ([1, 2, 3].includes(id)) rowsSource = regLeads.filter((l) => isSundayDate(l.nextDate) || (l.response || '').includes('Sunday'));
  else if (id === 4) rowsSource = regLeads.filter((l) => l.callDate === today || l.nextDate === today);
  else if (id === 5) rowsSource = regLeads.filter((l) => l.callDate >= addDaysISO(-7));
  else if (id === 6) rowsSource = regLeads.filter((l) => l.callDate >= addDaysISO(-30));
  else if (id === 8) rowsSource = regLeads.filter((l) => l.response === 'Converted');
  else if (id === 9) rowsSource = regLeads.filter((l) => l.response === 'Interested');
  else if (id === 10) rowsSource = regLeads.filter((l) => ['No Answer', 'Busy'].includes(l.response));
  else if (id === 11) rowsSource = regLeads.filter((l) => isOverdue(l.nextDate));
  else if (id === 12) rowsSource = regLeads.filter((l) => !l.response || l.response === 'Pending');
  else if (id === 13) rowsSource = state.leads;
  else if (id === 15) rowsSource = [...regLeads].sort((a, b) => computeSmartScore(b) - computeSmartScore(a)).slice(0, 10);
  else if (id === 16) rowsSource = [...regLeads].sort((a, b) => Number(b.dealValue || 0) - Number(a.dealValue || 0)).slice(0, 10);

  // Header
  doc.setFillColor(37, 99, 235);
  doc.rect(0, 0, 210, 26, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(15);
  doc.text(`Telecaller Pro Web — ${spec.title}`, 14, 16);

  doc.setTextColor(30, 41, 59);
  doc.setFontSize(10);
  doc.text(`Generated: ${today} | User: ${state.settings?.userName || 'Telecaller'} | Total Records: ${rowsSource.length}`, 14, 34);

  const tableRows = rowsSource.map((l) => [
    formatLeadSerial(l),
    l.name,
    l.phone,
    l.response || 'Pending',
    l.nextDate || '-',
    `${state.settings?.currency || '₹'}${l.dealValue || 0}`
  ]);

  if (doc.autoTable) {
    doc.autoTable({
      startY: 40,
      head: [['Serial', 'Client Name', 'Phone', 'Response', 'Next Date', 'Deal']],
      body: tableRows.length ? tableRows : [['-', 'No records found', '-', '-', '-', '-']],
      styles: { fontSize: 9 },
      headStyles: { fillColor: [37, 99, 235] }
    });
  }

  doc.setFontSize(8);
  doc.text('Generated by Telecaller Pro Web PWA', 14, 288);
  doc.save(`TCL-Report-${id}-${today}.pdf`);
  showToast(`📄 PDF डाउनलोड हो गया: ${spec.title}`);
}
