import { state, formatLeadSerial } from '../state.js';
import { computeSmartScore } from '../utils/score.js';
import { todayISO, isOverdue } from '../utils/date.js';
import { escapeHTML } from '../utils/helpers.js';

let charts = [];

export function renderReportsView() {
  charts.forEach((c) => c.destroy());
  charts = [];

  const container = document.getElementById('view-reports');
  const regLeads = state.leads.filter((l) => l.registerId === state.activeRegisterId);

  const responseCounts = {};
  regLeads.forEach((l) => {
    const r = l.response || 'Pending';
    responseCounts[r] = (responseCounts[r] || 0) + 1;
  });

  const top10 = [...regLeads]
    .sort((a, b) => computeSmartScore(b) - computeSmartScore(a))
    .slice(0, 10);

  const churnRisk = regLeads.filter((l) => isOverdue(l.nextDate) && l.response !== 'Converted').length;
  const todayDone = regLeads.filter((l) => l.callDate === todayISO()).length;
  const target = state.settings?.target || 50;

  container.innerHTML = `
    <div class="flex-between" style="margin-bottom:12px;">
      <h2>📈 Analytics & Reports</h2>
      <span class="badge">Target: ${todayDone} / ${target}</span>
    </div>

    <div class="grid-2" style="margin-bottom:14px;">
      <div class="card">
        <h4>Response Distribution</h4>
        <canvas id="chartResponsePie" height="220"></canvas>
      </div>
      <div class="card">
        <h4>Conversion Funnel</h4>
        <canvas id="chartFunnelBar" height="220"></canvas>
      </div>
    </div>

    <div class="grid-2" style="margin-bottom:14px;">
      <div class="card">
        <h4>Register-wise Leads</h4>
        <canvas id="chartRegisterBar" height="200"></canvas>
      </div>
      <div class="card">
        <h4>Target vs Achieved & Churn Risk</h4>
        <p style="margin:10px 0;">🎯 Daily Target Progress: <strong>${Math.round((todayDone / target) * 100)}%</strong></p>
        <p style="margin:10px 0; color:var(--danger);">⚠️ Churn Risk (Overdue): <strong>${churnRisk} Leads</strong></p>
        <p style="margin:10px 0; color:var(--success);">⏰ Best Call Window: <strong>10:30 AM – 1:00 PM & 5:00 PM – 7:30 PM</strong></p>
      </div>
    </div>

    <div class="card">
      <h4>🏆 Top 10 High-Score Clients</h4>
      ${top10
        .map(
          (l, i) => `
        <div class="flex-between" style="padding:8px 0; border-bottom:1px solid var(--border);">
          <span>${i + 1}. <strong>${escapeHTML(formatLeadSerial(l))} ${escapeHTML(l.name)}</strong> (${l.phone})</span>
          <span class="badge badge-success">Score: ${computeSmartScore(l)}</span>
        </div>
      `
        )
        .join('')}
    </div>
  `;

  if (window.Chart) {
    const ctx1 = document.getElementById('chartResponsePie');
    if (ctx1) {
      charts.push(
        new Chart(ctx1, {
          type: 'doughnut',
          data: {
            labels: Object.keys(responseCounts),
            datasets: [
              {
                data: Object.values(responseCounts),
                backgroundColor: ['#2563EB', '#0F9D58', '#DC2626', '#D97706', '#7C3AED', '#64748B', '#059669']
              }
            ]
          }
        })
      );
    }

    const ctx2 = document.getElementById('chartFunnelBar');
    if (ctx2) {
      const total = regLeads.length;
      const contacted = regLeads.filter((l) => Number(l.callCount || 0) > 0).length;
      const interested = regLeads.filter((l) => ['Interested', 'Sunday Visit', 'Converted'].includes(l.response)).length;
      const conv = regLeads.filter((l) => l.response === 'Converted').length;

      charts.push(
        new Chart(ctx2, {
          type: 'bar',
          data: {
            labels: ['Total', 'Contacted', 'Interested', 'Converted'],
            datasets: [{ label: 'Leads', data: [total, contacted, interested, conv], backgroundColor: '#2563EB' }]
          }
        })
      );
    }

    const ctx3 = document.getElementById('chartRegisterBar');
    if (ctx3) {
      charts.push(
        new Chart(ctx3, {
          type: 'bar',
          data: {
            labels: state.registers.map((r) => `Reg ${r.name}`),
            datasets: [
              {
                label: 'Leads Count',
                data: state.registers.map((r) => state.leads.filter((l) => l.registerId === r.id).length),
                backgroundColor: '#7C3AED'
              }
            ]
          }
        })
      );
    }
  }
}
