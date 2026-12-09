import { db } from './db.js';
import { uid } from './utils/helpers.js';

export const state = {
  currentRoute: 'leads',
  activeRegisterId: 'reg_a',
  activeProfileId: 'default',
  leads: [],
  registers: [],
  buttons: [],
  customFields: [],
  historyTypes: [],
  pdfTemplates: [],
  trash: [],
  settings: null,
  filters: {
    search: '',
    chip: 'all',
    sortBy: 'serial',
    sundaySub: 'all',
    dateFilter: ''
  },
  selectedLeadIds: new Set(),
  floatingCalls: []
};

const DEFAULT_SETTINGS = {
  userName: 'Telecaller',
  userPhone: '',
  pin: '',
  securityQuestion: 'आपके पहले स्कूल का नाम?',
  securityAnswer: '',
  target: 50,
  retryHours: 3,
  currency: '₹',
  tpl1: 'नमस्ते {name}, हमारी सेवा के बारे में बात करने के लिए धन्यवाद। अधिक जानकारी के लिए कॉल करें।',
  tpl2: 'Hello {name}, gentle reminder regarding our scheduled call today. Reply YES to confirm.',
  tpl3: 'नमस्ते {name}, इस रविवार हमारी विशेष विज़िट/डेमो के लिए आपका समय बुक किया गया है।',
  notify: true,
  dndStart: '21:00',
  dndEnd: '08:00',
  darkMode: false,
  language: 'hi',
  sessionPin: false,
  dailyBackup: true,
  weeklyBackup: false,
  changeBackup: true
};

const DEFAULT_BUTTONS = [
  // Bottom Nav Tabs
  { id: 'nav_leads', screen: 'nav', label: 'Leads', labelHindi: 'लीड्स', icon: 'fa-list-check', color: '#2563EB', actionType: 'route', actionValue: 'leads', position: 1, isCustom: false, isHidden: false, profileId: 'default' },
  { id: 'nav_kanban', screen: 'nav', label: 'Kanban', labelHindi: 'कानबान', icon: 'fa-columns', color: '#7C3AED', actionType: 'route', actionValue: 'kanban', position: 2, isCustom: false, isHidden: false, profileId: 'default' },
  { id: 'nav_calendar', screen: 'nav', label: 'Calendar', labelHindi: 'कैलेंडर', icon: 'fa-calendar-days', color: '#0F9D58', actionType: 'route', actionValue: 'calendar', position: 3, isCustom: false, isHidden: false, profileId: 'default' },
  { id: 'nav_reports', screen: 'nav', label: 'Reports', labelHindi: 'रिपोर्ट्स', icon: 'fa-chart-pie', color: '#D97706', actionType: 'route', actionValue: 'reports', position: 4, isCustom: false, isHidden: false, profileId: 'default' },
  { id: 'nav_settings', screen: 'nav', label: 'Settings', labelHindi: 'सेटिंग्स', icon: 'fa-gear', color: '#475569', actionType: 'route', actionValue: 'settings', position: 5, isCustom: false, isHidden: false, profileId: 'default' },

  // Call Outcomes
  { id: 'out_sunday', screen: 'outcome', label: 'Sunday Visit', labelHindi: 'रविवार विज़िट', icon: 'fa-calendar-check', color: '#DC2626', actionType: 'outcome', actionValue: 'Sunday Visit', position: 1, isCustom: false, isHidden: false, profileId: 'default' },
  { id: 'out_interested', screen: 'outcome', label: 'Interested', labelHindi: 'इच्छुक', icon: 'fa-thumbs-up', color: '#0F9D58', actionType: 'outcome', actionValue: 'Interested', position: 2, isCustom: false, isHidden: false, profileId: 'default' },
  { id: 'out_later', screen: 'outcome', label: 'Call Later', labelHindi: 'बाद में कॉल', icon: 'fa-clock', color: '#2563EB', actionType: 'outcome', actionValue: 'Call Later', position: 3, isCustom: false, isHidden: false, profileId: 'default' },
  { id: 'out_busy', screen: 'outcome', label: 'Busy', labelHindi: 'व्यस्त', icon: 'fa-phone-slash', color: '#D97706', actionType: 'outcome', actionValue: 'Busy', position: 4, isCustom: false, isHidden: false, profileId: 'default' },
  { id: 'out_noans', screen: 'outcome', label: 'No Answer', labelHindi: 'जवाब नहीं', icon: 'fa-phone-missed', color: '#64748B', actionType: 'outcome', actionValue: 'No Answer', position: 5, isCustom: false, isHidden: false, profileId: 'default' },
  { id: 'out_notint', screen: 'outcome', label: 'Not Interested', labelHindi: 'रुचि नहीं', icon: 'fa-ban', color: '#991B1B', actionType: 'outcome', actionValue: 'Not Interested', position: 6, isCustom: false, isHidden: false, profileId: 'default' },
  { id: 'out_conv', screen: 'outcome', label: 'Converted', labelHindi: 'कन्वर्टेड', icon: 'fa-circle-check', color: '#059669', actionType: 'outcome', actionValue: 'Converted', position: 7, isCustom: false, isHidden: false, profileId: 'default' },

  // Filter Chips
  { id: 'flt_all', screen: 'filter', label: 'All', labelHindi: 'सभी', icon: 'fa-layer-group', color: '#2563EB', actionType: 'filter', actionValue: 'all', position: 1, isCustom: false, isHidden: false, profileId: 'default' },
  { id: 'flt_sun', screen: 'filter', label: 'Interested Sunday', labelHindi: 'रविवार इच्छुक', icon: 'fa-sun', color: '#DC2626', actionType: 'filter', actionValue: 'sunday', position: 2, isCustom: false, isHidden: false, profileId: 'default' },
  { id: 'flt_picked', screen: 'filter', label: 'Picked', labelHindi: 'बात हुई', icon: 'fa-phone', color: '#0F9D58', actionType: 'filter', actionValue: 'picked', position: 3, isCustom: false, isHidden: false, profileId: 'default' },
  { id: 'flt_notpicked', screen: 'filter', label: 'Not Picked', labelHindi: 'नहीं उठाया', icon: 'fa-phone-slash', color: '#D97706', actionType: 'filter', actionValue: 'not_picked', position: 4, isCustom: false, isHidden: false, profileId: 'default' },
  { id: 'flt_positive', screen: 'filter', label: 'Positive', labelHindi: 'पॉजिटिव', icon: 'fa-star', color: '#7C3AED', actionType: 'filter', actionValue: 'positive', position: 5, isCustom: false, isHidden: false, profileId: 'default' },
  { id: 'flt_pending', screen: 'filter', label: 'Pending', labelHindi: 'पेंडिंग', icon: 'fa-hourglass', color: '#475569', actionType: 'filter', actionValue: 'pending', position: 6, isCustom: false, isHidden: false, profileId: 'default' },
  { id: 'flt_overdue', screen: 'filter', label: 'Overdue', labelHindi: 'ओवरड्यू', icon: 'fa-triangle-exclamation', color: '#DC2626', actionType: 'filter', actionValue: 'overdue', position: 7, isCustom: false, isHidden: false, profileId: 'default' },

  // Remark Chips
  { id: 'rem_1', screen: 'remark', label: 'Sunday Visit Confirm', labelHindi: 'रविवार विज़िट पक्की', icon: 'fa-check', color: '#DC2626', actionType: 'remark', actionValue: 'रविवार को विज़िट के लिए सहमत', position: 1, isCustom: false, isHidden: false, profileId: 'default' },
  { id: 'rem_2', screen: 'remark', label: 'Send Details on WA', labelHindi: 'व्हाट्सएप पर डिटेल भेजें', icon: 'fa-brands fa-whatsapp', color: '#0F9D58', actionType: 'remark', actionValue: 'WhatsApp पर ब्रोशर और रेट भेजा गया', position: 2, isCustom: false, isHidden: false, profileId: 'default' },
  { id: 'rem_3', screen: 'remark', label: 'Call Evening', labelHindi: 'शाम को कॉल करें', icon: 'fa-moon', color: '#2563EB', actionType: 'remark', actionValue: 'शाम 6 बजे के बाद दोबारा कॉल करें', position: 3, isCustom: false, isHidden: false, profileId: 'default' },
  { id: 'rem_4', screen: 'remark', label: 'Family Discussion', labelHindi: 'परिवार से बात करेंगे', icon: 'fa-users', color: '#7C3AED', actionType: 'remark', actionValue: 'परिवार से सलाह लेकर बताएंगे', position: 4, isCustom: false, isHidden: false, profileId: 'default' }
];

const DEFAULT_HISTORY_TYPES = [
  { id: 'ht_call', name: 'Call Log', labelHindi: 'कॉल लॉग', icon: 'fa-phone', color: '#2563EB', isCustom: false },
  { id: 'ht_wa', name: 'WhatsApp', labelHindi: 'व्हाट्सएप', icon: 'fa-brands fa-whatsapp', color: '#0F9D58', isCustom: false },
  { id: 'ht_visit', name: 'Site Visit', labelHindi: 'साइट विज़िट', icon: 'fa-location-dot', color: '#DC2626', isCustom: false },
  { id: 'ht_note', name: 'Note', labelHindi: 'नोट', icon: 'fa-note-sticky', color: '#D97706', isCustom: false }
];

export async function initAppState() {
  let settings = await db.getSettings();
  if (!settings) {
    settings = { ...DEFAULT_SETTINGS };
    await db.saveSettings(settings);
  }
  state.settings = settings;

  let registers = await db.getAll('registers');
  if (!registers.length) {
    const regA = { id: 'reg_a', name: 'A', displayOrder: 1, color: '#2563EB', isActive: true };
    await db.put('registers', regA.id, regA);
    registers = [regA];
  }
  state.registers = registers.sort((a, b) => a.displayOrder - b.displayOrder);
  const savedReg = localStorage.getItem('tcl_active_reg');
  if (savedReg && state.registers.some((r) => r.id === savedReg)) {
    state.activeRegisterId = savedReg;
  } else {
    state.activeRegisterId = state.registers[0].id;
  }

  let buttons = await db.getAll('buttons');
  if (!buttons.length) {
    for (const b of DEFAULT_BUTTONS) {
      await db.put('buttons', b.id, b);
    }
    buttons = [...DEFAULT_BUTTONS];
  }
  state.buttons = buttons;

  let historyTypes = await db.getAll('historyTypes');
  if (!historyTypes.length) {
    for (const ht of DEFAULT_HISTORY_TYPES) {
      await db.put('historyTypes', ht.id, ht);
    }
    historyTypes = [...DEFAULT_HISTORY_TYPES];
  }
  state.historyTypes = historyTypes;

  state.customFields = await db.getAll('customFields');
  state.leads = await db.getAll('leads');
  state.trash = await db.getAll('trash');
}

export async function reloadLeads() {
  state.leads = await db.getAll('leads');
  state.trash = await db.getAll('trash');
}

export function getActiveRegister() {
  return state.registers.find((r) => r.id === state.activeRegisterId) || state.registers[0];
}

export function getNextSerialForRegister(registerId) {
  const regLeads = state.leads.filter((l) => l.registerId === registerId);
  if (!regLeads.length) return 1;
  const used = new Set(regLeads.map((l) => Number(l.serial)));
  let s = 1;
  while (used.has(s)) s++;
  return s;
}

export function formatLeadSerial(lead) {
  const reg = state.registers.find((r) => r.id === lead.registerId);
  const prefix = reg ? reg.name : 'A';
  return `${prefix}${lead.serial}`;
}

export async function resetDefaults() {
  await db.clearStore('buttons');
  for (const b of DEFAULT_BUTTONS) {
    await db.put('buttons', b.id, { ...b, id: b.id || uid('btn') });
  }
  state.buttons = await db.getAll('buttons');
}
