export function normalizePhone(raw) {
  if (!raw) return '';
  let digits = String(raw).replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) {
    digits = digits.slice(2);
  } else if (digits.length === 11 && digits.startsWith('0')) {
    digits = digits.slice(1);
  }
  return digits.slice(0, 10);
}

export function formatPhoneHTML(raw) {
  const clean = normalizePhone(raw);
  if (clean.length !== 10) {
    return `<span class="phone-display">${raw || '-'}</span>`;
  }
  const first6 = clean.slice(0, 6);
  const last4 = clean.slice(6);
  return `<span class="phone-display">${first6}<span class="phone-last4">${last4}</span></span>`;
}

export function getWhatsAppUrl(phone, text = '') {
  const clean = normalizePhone(phone);
  const encoded = encodeURIComponent(text);
  return `https://wa.me/91${clean}${text ? `?text=${encoded}` : ''}`;
}

export function getTelUrl(phone) {
  const clean = normalizePhone(phone);
  return `tel:+91${clean}`;
}
