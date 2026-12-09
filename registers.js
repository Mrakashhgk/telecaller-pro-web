import { db } from '../db.js';
import { state, getNextSerialForRegister } from '../state.js';
import { uid, showModal, showToast } from '../utils/helpers.js';

export function renderRegisterDrawer(onSwitch) {
  const listEl = document.getElementById('drawerRegisterList');
  const badgeEl = document.getElementById('activeRegisterBadge');
  if (!listEl) return;

  const activeReg = state.registers.find((r) => r.id === state.activeRegisterId) || state.registers[0];
  if (badgeEl && activeReg) {
    badgeEl.textContent = `Register ${activeReg.name}`;
  }

  listEl.innerHTML = state.registers
    .map((reg) => {
      const count = state.leads.filter((l) => l.registerId === reg.id).length;
      const isAct = reg.id === state.activeRegisterId;
      return `
        <div class="reg-item ${isAct ? 'active' : ''}" data-reg-id="${reg.id}">
          <span>📒 Register ${reg.name} (${count})</span>
          <div class="flex-wrap">
            <button type="button" class="btn-xs btn-ghost" data-reg-edit="${reg.id}" title="Rename">✏️</button>
            ${state.registers.length > 1 ? `<button type="button" class="btn-xs btn-ghost" data-reg-del="${reg.id}" title="Delete">🗑</button>` : ''}
          </div>
        </div>
      `;
    })
    .join('');

  listEl.onclick = async (e) => {
    const editId = e.target.dataset.regEdit;
    const delId = e.target.dataset.regDel;
    if (editId) {
      e.stopPropagation();
      const reg = state.registers.find((r) => r.id === editId);
      const newName = prompt('Register का नया नाम:', reg.name);
      if (newName && newName.trim()) {
        reg.name = newName.trim();
        await db.put('registers', reg.id, reg);
        renderRegisterDrawer(onSwitch);
        onSwitch();
      }
      return;
    }
    if (delId) {
      e.stopPropagation();
      if (!confirm('इस Register को हटाएँ? इसकी सभी लीड्स पहले Register में शिफ्ट हो जाएँगी।')) return;
      const targetReg = state.registers.find((r) => r.id !== delId);
      for (const lead of state.leads.filter((l) => l.registerId === delId)) {
        lead.registerId = targetReg.id;
        lead.serial = getNextSerialForRegister(targetReg.id);
        await db.put('leads', lead.id, lead);
      }
      await db.remove('registers', delId);
      state.registers = state.registers.filter((r) => r.id !== delId);
      if (state.activeRegisterId === delId) state.activeRegisterId = targetReg.id;
      showToast('Register हटाया गया और लीड्स सुरक्षित शिफ्ट की गईं');
      renderRegisterDrawer(onSwitch);
      onSwitch();
      return;
    }

    const row = e.target.closest('.reg-item');
    if (row) {
      state.activeRegisterId = row.dataset.regId;
      localStorage.setItem('tcl_active_reg', state.activeRegisterId);
      renderRegisterDrawer(onSwitch);
      onSwitch();
    }
  };
}

export function openCreateRegisterDialog(onCreated) {
  showModal({
    title: '➕ नया Register बनाएँ',
    bodyHTML: `
      <div class="form-group">
        <label>Register का नाम (जैसे: B, C, Sunday, VIP)</label>
        <input id="newRegName" class="input" placeholder="B" maxlength="15" />
      </div>
      <div class="form-group">
        <label>रंग चुनें</label>
        <input id="newRegColor" class="input" type="color" value="#7C3AED" />
      </div>
    `,
    footerHTML: `<button type="button" class="btn btn-primary" id="saveNewRegBtn">Create Register</button>`,
    onMount: (host, close) => {
      host.querySelector('#saveNewRegBtn').onclick = async () => {
        const name = host.querySelector('#newRegName').value.trim();
        if (!name) return showToast('नाम लिखें');
        const reg = {
          id: uid('reg'),
          name,
          displayOrder: state.registers.length + 1,
          color: host.querySelector('#newRegColor').value,
          isActive: true
        };
        await db.put('registers', reg.id, reg);
        state.registers.push(reg);
        state.activeRegisterId = reg.id;
        localStorage.setItem('tcl_active_reg', reg.id);
        showToast(`Register "${name}" तैयार है`);
        close();
        if (onCreated) onCreated(reg);
      };
    }
  });
}
