import {
  createStore,
  get,
  set,
  del,
  entries,
  clear
} from 'https://cdn.jsdelivr.net/npm/idb-keyval@6.2.1/+esm';

const STORE_NAMES = [
  'leads',
  'history',
  'attachments',
  'customFields',
  'followupChain',
  'trash',
  'registers',
  'buttons',
  'pdfTemplates',
  'historyTypes',
  'settings'
];

const stores = {};
for (const name of STORE_NAMES) {
  stores[name] = createStore(`tcl-pro-${name}-db`, name);
}

export const db = {
  async getAll(storeName) {
    try {
      const rows = await entries(stores[storeName]);
      return rows.map(([, val]) => val);
    } catch (err) {
      console.error('DB getAll error:', storeName, err);
      return [];
    }
  },

  async getById(storeName, id) {
    try {
      return await get(id, stores[storeName]);
    } catch (err) {
      console.error('DB getById error:', storeName, id, err);
      return null;
    }
  },

  async put(storeName, id, value) {
    try {
      await set(id, value, stores[storeName]);
      this.trackChange();
      return value;
    } catch (err) {
      console.error('DB put error:', storeName, id, err);
      throw err;
    }
  },

  async remove(storeName, id) {
    try {
      await del(id, stores[storeName]);
      this.trackChange();
    } catch (err) {
      console.error('DB remove error:', storeName, id, err);
    }
  },

  async clearStore(storeName) {
    await clear(stores[storeName]);
  },

  async getSettings() {
    const s = await get('app_settings', stores.settings);
    return s || null;
  },

  async saveSettings(settingsObj) {
    await set('app_settings', settingsObj, stores.settings);
    return settingsObj;
  },

  trackChange() {
    const count = Number(localStorage.getItem('tcl_change_count') || 0) + 1;
    localStorage.setItem('tcl_change_count', String(count));
    window.dispatchEvent(new CustomEvent('tcl:datachanged', { detail: { count } }));
  },

  async exportAll() {
    const dump = { exportedAt: new Date().toISOString(), version: '1.0.0', stores: {} };
    for (const name of STORE_NAMES) {
      if (name === 'settings') {
        dump.stores.settings = await this.getSettings();
      } else {
        dump.stores[name] = await this.getAll(name);
      }
    }
    dump.floatingCustomizations = JSON.parse(localStorage.getItem('tcl_floating_cfg') || '{}');
    return dump;
  },

  async importAll(dump, mode = 'merge') {
    if (!dump || !dump.stores) throw new Error('Invalid backup format');
    for (const name of STORE_NAMES) {
      if (mode === 'replace') {
        await this.clearStore(name);
      }
      if (name === 'settings' && dump.stores.settings) {
        await this.saveSettings(dump.stores.settings);
      } else if (Array.isArray(dump.stores[name])) {
        for (const item of dump.stores[name]) {
          if (item && item.id) {
            await set(item.id, item, stores[name]);
          }
        }
      }
    }
    if (dump.floatingCustomizations) {
      localStorage.setItem('tcl_floating_cfg', JSON.stringify(dump.floatingCustomizations));
    }
  }
};
