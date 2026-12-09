import { state, formatLeadSerial } from '../state.js';
import { computeSmartScore } from '../utils/score.js';
import { todayISO, isOverdue } from '../utils/date.js';
import { getWhatsAppUrl } from '../utils/phone.js';
import { escapeHTML, showModal, showToast } from '../utils/helpers.js';
import { openCallModal } from './call.js';

const TOOLS_LIST = [
  { id: 1, icon: '⚡', title: 'Smart Call List Generator', desc: 'Top-scored leads की ऑटो कॉलिंग क्यू' },
  { id: 2, icon: '⏰', title: 'Best Time to Call Predictor', desc: 'सबसे ज़्यादा पिकअप होने वाला समय' },
  { id: 3, icon: '💬', title: 'WhatsApp Auto-Message Queue', desc: 'एक-क्लिक बल्क WhatsApp मैसेज लिस्ट' },
  { id: 4, icon: '🎯', title: 'Daily Mission Dashboard', desc: 'आज का लक्ष्य और प्रगति मीटर' },
  { id: 5, icon: '📵', title: 'Missed Call Tracker', desc: 'Not Picked / Busy लीड्स की री-डायल सूची' },
  { id: 6, icon: '🔔', title: 'Smart Time Reminder', desc: 'अगली कॉल का अलर्ट सेट करें' },
  { id: 7, icon: '📊', title: 'Weekly Business Summary', desc: '7 दिनों का परफॉर्मेंस सार' },
  { id: 8, icon: '🔗', title: 'Follow-up Chain', desc: 'मल्टी-स्टेप फॉलो-अप प्लानर' },
  { id: 9, icon: '🏆', title: 'Leaderboard / Streak', desc: 'आपकी कॉलिंग स्ट्रीक और रैंक' },
  { id: 10, icon: '🎙️', title: 'Voice Note History', desc: 'बोलकर सेव किए गए सभी नोट्स' },
  { id: 11, icon: '🔎', title: 'Reverse Search', desc: 'आखिरी 4 अंकों या रिमार्क से खोजें' },
  { id: 12, icon: '📦', title: 'Product-wise Pipeline', desc: 'प्रोडक्ट के अनुसार लीड्स विभाजन' },
  { id: 13, icon: '🚀', title: 'Goal Setter', desc: 'डेली टारगेट अपडेट करें' },
  { id: 14, icon: '⏳', title: 'Client Lifetime Timeline', desc: 'ग्राहक की पूरी यात्रा देखें' },
  { id: 15, icon: '✨', title: 'Golden Hour Alert', desc: 'हाई-कन्वर्ज़न कॉलिंग स्लॉट' },
  { id: 16, icon: '👯', title: 'Duplicate Merge Assistant', desc: 'एक जैसे मोबाइल नंबर खोजें' },
  { id: 17, icon: '✂️', title: 'Voice Memo Recorder', desc: 'त्वरित वॉइस नोट रिकॉर्ड करें' },
  { id: 18, icon: '🤖', title: 'Auto Note from Call', desc: 'स्मार्ट कॉल समरी टेम्पलेट' },
  { id: 19, icon: '📤', title: 'Share Lead Card', desc: 'टीम को लीड कार्ड शेयर करें' },
  { id: 20, icon: '🎂', title: 'Birthday/Anniversary Reminder', desc: 'विशेष अवसरों पर शुभकामनाएँ' }
];

export function renderToolsSubpage() {
  const container = document.getElementById('view-subpage');
  container.innerHTML = `
    <div class="flex-between" style="margin-bottom:12px;">
      <h2>🎯 Smart Telecaller Tools (20)</h2>
      <button type="button" class="btn btn-sm btn-secondary" id="backFromToolsBtn">← Back</button>
    </div>
    <div class="tools-grid">
      ${TOOLS_LIST.map(
        (t) => `
        <button type="button" class="tool-card" data-tool-id="${t.id}">
          <div style="font-size:1.6rem; margin-bottom:6px;">${t.icon}</div>
          <strong>${t.id}. ${t.title}</strong>
          <p class="muted" style="margin-top:4px;">${t.desc}</p>
        </button>
      `
      ).join('')}
    </div>
  `;

  container.querySelector('#backFromToolsBtn').onclick = () => {
    window.dispatchEvent(new CustomEvent('tcl:navigate', { detail: 'leads' }));
  };

  container.querySelectorAll('[data-tool-id]').forEach((card) => {
    card.onclick = () => runTool(Number(card.dataset.toolId));
  });
}

function runTool(id) {
  const tool = TOOLS_LIST.find((t) => t.id === id);
  const regLeads = state.leads.filter((l) => l.registerId === state.activeRegisterId);

  if (id === 1) {
    const sorted = [...regLeads].sort((a, b) => computeSmartScore(b) - computeSmartScore(a));
    if (!sorted.length) return showToast('कोई लीड उपलब्ध नहीं');
    openCallModal(sorted[0], sorted);
    return;
  }

  if (id === 3) {
    const list = regLeads.slice(0, 15);
    showModal({
      title: '💬 WhatsApp Auto-Message Queue',
      bodyHTML: list
        .map(
          (l) => `
        <div class="flex-between" style="padding:8px 0; border-bottom:1px solid var(--border);">
          <span><strong>${escapeHTML(l.name)}</strong> (${l.phone})</span>
          <a class="btn btn-xs btn-success" href="${getWhatsAppUrl(l.phone, (state.settings?.tpl1 || '').replace('{name}', l.name))}" target="_blank">Send 💬</a>
        </div>
      `
        )
        .join('')
    });
    return;
  }

  if (id === 16) {
    const seen = new Map();
    const dups = [];
    for (const l of state.leads) {
      if (seen.has(l.phone)) dups.push([seen.get(l.phone), l]);
      else seen.set(l.phone, l);
    }
    showModal({
      title: '👯 Duplicate Merge Assistant',
      bodyHTML: dups.length
        ? dups.map(([a, b]) => `<div class="card" style="margin-bottom:8px;">${a.name} (${formatLeadSerial(a)}) ↔ ${b.name} (${formatLeadSerial(b)}) : <strong>${a.phone}</strong></div>`).join('')
        : '<p class="muted">कोई डुप्लिकेट नंबर नहीं मिला! 🎉</p>'
    });
    return;
  }

  const overdue = regLeads.filter((l) => isOverdue(l.nextDate)).length;
  const todayCalls = regLeads.filter((l) => l.callDate === todayISO()).length;
  showModal({
    title: `${tool.icon} ${tool.title}`,
    bodyHTML: `
      <p>${tool.desc}</p>
      <div class="card" style="margin-top:10px;">
        <p>• Total Register Leads: <strong>${regLeads.length}</strong></p>
        <p>• Today Completed Calls: <strong>${todayCalls}</strong></p>
        <p>• Overdue Follow-ups: <strong>${overdue}</strong></p>
        <p>• Golden Calling Window: <strong>11:00 AM - 01:00 PM</strong></p>
      </div>
    `
  });
}
