import { db } from '../db.js';
import { state, reloadLeads } from '../state.js';
import { escapeHTML, showToast } from '../utils/helpers.js';

export async function purgeExpiredTrash() {
  const items = await db.getAll('trash');
  const cutoff = Date.now() - 30 * 24 * 60 * 60 * 1000;
  let purged = 0;
  for (const item of items) {
    if (new Date(item.deletedAt).getTime() < cutoff) {
      await db.remove('trash', item.id);
      purged++;
    }
  }
  if (purged > 0) showToast(`🗑 30-दिन पुराने ${purged} आइटम Trash से हटाए गए`);
}

export async function renderTrashSubpage() {
  await reloadLeads();
  const container = document.getElementById('view-subpage');
  container.innerHTML = `
    <div class="flex-between" style="margin-bottom:12px;">
      <h2>🗑 Trash (${state.trash.length})</h2>
      <div class="flex-wrap">
        <button type="button" class="btn btn-sm btn-success" id="restoreAllTrashBtn">♻️ Restore All</button>
        <button type="button" class="btn btn-sm btn-secondary" id="backFromTrashBtn">← Back</button>
      </div>
    </div>
    <p class="muted" style="margin-bottom:10px;">नोट: 30 दिनों के बाद Trash आइटम अपने-आप स्थायी रूप से हट जाते हैं।</p>

    ${
      state.trash.length === 0
        ? '<div class="card">Trash खाली है।</div>'
        : state.trash
            .map((t) => {
              const lead = JSON.parse(t.leadJson);
              return `
                <div class="card flex-between" style="margin-bottom:8px;">
                  <div>
                    <strong>${escapeHTML(lead.name)}</strong> (${lead.phone})
                    <div class="muted">Deleted: ${new Date(t.deletedAt).toLocaleDateString('en-IN')}</div>
                  </div>
                  <div class="flex-wrap">
                    <button type="button" class="btn btn-xs btn-success" data-tr-res="${t.id}">♻️ Restore</button>
                    <button type="button" class="btn btn-xs btn-danger" data-tr-del="${t.id}">❌ Delete</button>
                  </div>
                </div>
              `;
            })
            .join('')
    }
  `;

  container.querySelector('#backFromTrashBtn').onclick = () => {
    window.dispatchEvent(new CustomEvent('tcl:navigate', { detail: 'leads' }));
  };

  container.querySelector('#restoreAllTrashBtn').onclick = async () => {
    for (const t of state.trash) {
      const lead = JSON.parse(t.leadJson);
      await db.put('leads', lead.id, lead);
      await db.remove('trash', t.id);
    }
    await reloadLeads();
    showToast('सभी लीड्स Restore हो गईं');
    renderTrashSubpage();
  };

  container.querySelectorAll('[data-tr-res]').forEach((b) => {
    b.onclick = async () => {
      const item = state.trash.find((x) => x.id === b.dataset.trRes);
      if (item) {
        const lead = JSON.parse(item.leadJson);
        await db.put('leads', lead.id, lead);
        await db.remove('trash', item.id);
        await reloadLeads();
        showToast('Lead Restore हो गई');
        renderTrashSubpage();
      }
    };
  });

  container.querySelectorAll('[data-tr-del]').forEach((b) => {
    b.onclick = async () => {
      await db.remove('trash', b.dataset.trDel);
      await reloadLeads();
      showToast('स्थायी रूप से हटाया गया');
      renderTrashSubpage();
    };
  });
}
