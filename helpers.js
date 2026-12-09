export function uid(prefix = 'id') {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function showToast(msg, duration = 2800) {
  const host = document.getElementById('toastContainer');
  if (!host) return;
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  host.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    setTimeout(() => el.remove(), 200);
  }, duration);
}

export function vibrate(pattern = 25) {
  if (navigator.vibrate) {
    try { navigator.vibrate(pattern); } catch (_) {}
  }
}

export function playBeep(freq = 660, duration = 0.14) {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.value = freq;
    gain.gain.value = 0.08;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration);
  } catch (_) {}
}

export function escapeHTML(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function attachLongPress(element, onLongPress, delay = 550) {
  let timer = null;
  const start = (e) => {
    timer = setTimeout(() => {
      vibrate(35);
      onLongPress(e);
    }, delay);
  };
  const cancel = () => {
    if (timer) clearTimeout(timer);
    timer = null;
  };
  element.addEventListener('touchstart', start, { passive: true });
  element.addEventListener('touchend', cancel);
  element.addEventListener('touchmove', cancel);
  element.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    onLongPress(e);
  });
}

export function showModal({ title, bodyHTML, footerHTML = '', onMount = null }) {
  const host = document.getElementById('modalHost');
  host.innerHTML = `
    <div class="modal-box">
      <div class="modal-header">
        <strong>${title}</strong>
        <button type="button" class="icon-btn" id="closeModalX" aria-label="Close">
          <i class="fa-solid fa-xmark"></i>
        </button>
      </div>
      <div class="modal-body">${bodyHTML}</div>
      ${footerHTML ? `<div class="modal-footer">${footerHTML}</div>` : ''}
    </div>
  `;
  host.classList.remove('hidden');
  const close = () => {
    host.classList.add('hidden');
    host.innerHTML = '';
  };
  host.querySelector('#closeModalX').addEventListener('click', close);
  host.addEventListener('click', (e) => {
    if (e.target === host) close();
  });
  if (onMount) onMount(host, close);
  return close;
}
