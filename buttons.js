import { db } from '../db.js';
import { state, resetDefaults } from '../state.js';
import { uid, showModal, showToast, attachLongPress } from '../utils/helpers.js';

export function getButtonsForScreen(screen) {
  return state.buttons
    .filter((b) => b.screen === screen && !b.isHidden)
    .sort((a, b) => Number(a.position || 0) - Number(b.position || 0));
}

export function bindDynamicButton(el, buttonObj, onRefresh) {
  attachLongPress(el, (e) => {
    const menu = document.getElementById('contextMenuHost');
    const x = Math.min((e.clientX || e.touches?.[0]?.clientX || 120), window.innerWidth - 210);
    const y = Math.min((e.clientY || e.touches?.[0]?.clientY || 160), window.innerHeight - 230);
    menu.style.left = `${x}px`;
    menu.style.top = `${y}px`;
    menu.innerHTML = `
      <button type="button" data-act="edit"><i class="fa-solid fa-pen"></i> Edit Button</button>
      <button type="button" data-act="new"><i class="fa-solid fa-plus"></i> ＋ New Button</button>
      <button type="button" data-act="hide"><i class="fa-solid fa-eye-slash"></i> Hide</button>
      <button type="button" data-act="up"><i class="fa-solid fa-arrow-up"></i> Move Earlier</button>
      <button type="button" data-act="down"><i class="fa-solid fa-arrow-down"></i> Move Later</button>
      <button type="button" data-act="reset"><i class="fa-solid fa-rotate-left"></i> Reset to Default</button>
      ${buttonObj.isCustom ? `<button type="button" data-act="delete" class="danger"><i class="fa-solid fa-trash"></i> Delete</button>` : ''}
    `;
    menu.classList.remove('hidden');

    const closeMenu = () => menu.classList.add('hidden');
    setTimeout(() => document.addEventListener('click', closeMenu, { once: true }), 10);

    menu.onclick = async (ev) => {
      const btn = ev.target.closest('button');
      if (!btn) return;
      const act = btn.dataset.act;
      if (act === 'edit') {
        openButtonEditor(buttonObj, buttonObj.screen, onRefresh);
      } else if (act === 'new') {
        openButtonEditor(null, buttonObj.screen, onRefresh);
      } else if (act === 'hide') {
        buttonObj.isHidden = true;
        await db.put('buttons', buttonObj.id, buttonObj);
        showToast('बटन छुपा दिया गया');
        onRefresh();
      } else if (act === 'up' || act === 'down') {
        buttonObj.position = Number(buttonObj.position || 1) + (act === 'up' ? -1.5 : 1.5);
        await db.put('buttons', buttonObj.id, buttonObj);
        onRefresh();
      } else if (act === 'reset') {
        await resetDefaults();
        showToast('डिफ़ॉल्ट बटन रीसेट हो गए');
        onRefresh();
      } else if (act === 'delete') {
        await db.remove('buttons', buttonObj.id);
        state.buttons = state.buttons.filter((b) => b.id !== buttonObj.id);
        showToast('बटन हटाया गया');
        onRefresh();
      }
    };
  });
}

export function openButtonEditor(existingBtn, screen, onRefresh) {
  const isEdit = Boolean(existingBtn);
  const b = existingBtn || {
    id: uid('btn'),
    screen,
    label: '',
    labelHindi: '',
    icon: 'fa-bolt',
    color: '#2563EB',
    actionType: screen,
    actionValue: '',
    position: 99,
    isCustom: true,
    isHidden: false,
    profileId: state.activeProfileId
  };

  showModal({
    title: isEdit ? '✏️ बटन संपादित करें' : '＋ नया बटन जोड़ें',
    bodyHTML: `
      <div class="form-group">
        <label>English Label *</label>
        <input id="btnLblEn" class="input" value="${b.label}" placeholder="e.g. Site Visit" />
      </div>
      <div class="form-group">
        <label>हिंदी लेबल (Hindi)</label>
        <input id="btnLblHi" class="input" value="${b.labelHindi}" placeholder="उदा. साइट विज़िट" />
      </div>
      <div class="grid-2">
        <div class="form-group">
          <label>FontAwesome Icon</label>
          <input id="btnIcon" class="input" value="${b.icon}" placeholder="fa-star" />
        </div>
        <div class="form-group">
          <label>Color</label>
          <input id="btnColor" class="input" type="color" value="${b.color}" />
        </div>
      </div>
      <div class="form-group">
        <label>Action Value / Text</label>
        <input id="btnVal" class="input" value="${b.actionValue}" placeholder="Response या Remark text" />
      </div>
    `,
    footerHTML: `
      <button type="button" class="btn btn-primary" id="saveDynBtn">💾 Save Button</button>
    `,
    onMount: (host, close) => {
      host.querySelector('#saveDynBtn').onclick = async () => {
        const lbl = host.querySelector('#btnLblEn').value.trim();
        if (!lbl) return showToast('Label आवश्यक है');
        b.label = lbl;
        b.labelHindi = host.querySelector('#btnLblHi').value.trim() || lbl;
        b.icon = host.querySelector('#btnIcon').value.trim() || 'fa-circle';
        b.color = host.querySelector('#btnColor').value;
        b.actionValue = host.querySelector('#btnVal').value.trim() || lbl;
        await db.put('buttons', b.id, b);
        const idx = state.buttons.findIndex((x) => x.id === b.id);
        if (idx >= 0) state.buttons[idx] = b;
        else state.buttons.push(b);
        showToast('बटन सेव हो गया');
        close();
        if (onRefresh) onRefresh();
      };
    }
  });
}
