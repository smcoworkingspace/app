/**
 * S&M Coworking Space — Offline-First Local Store + Google Apps Script Sync Queue
 */
const STORE_KEY = "sm_coworking_db_v1";
const QUEUE_KEY = "sm_coworking_queue_v1";
const CFG_KEY = "sm_coworking_cfg_v1";

const DEFAULT_DB = {
  clients: [],
  sessions: [],
  crm: [],
  accounting: [],
  calendar: [],
  dayLogs: [],
  contracts: [],
  googleEvents: [],
  reminders: [], // Local + synced custom reminders
  lastSyncedAt: null
};

window.SMStore = {
  db: loadDB(),
  queue: loadQueue(),
  cfg: loadCfg(),
  isSyncing: false,

  saveDB() {
    localStorage.setItem(STORE_KEY, JSON.stringify(this.db));
  },

  saveQueue() {
    localStorage.setItem(QUEUE_KEY, JSON.stringify(this.queue));
    this.updateSyncBadge();
  },

  saveCfg(webAppUrl, pin) {
    this.cfg = { webAppUrl: webAppUrl.trim(), pin: pin.trim() };
    localStorage.setItem(CFG_KEY, JSON.stringify(this.cfg));
  },

  isConfigured() {
    return Boolean(this.cfg.webAppUrl && this.cfg.pin);
  },

  /**
   * Optimistically writes locally (<5ms) and queues background push to Google Sheets
   */
  upsert(domainKey, dbField, idKey, record) {
    record.updatedAt = new Date().toISOString();
    const list = this.db[dbField];
    const idx = list.findIndex((r) => String(r[idKey]) === String(record[idKey]));
    if (idx >= 0) {
      list[idx] = { ...list[idx], ...record };
    } else {
      list.unshift(record);
    }
    this.saveDB();

    this.queue.push({
      opId: "OP-" + Date.now() + "-" + Math.random().toString(36).slice(2, 6),
      action: domainKey === "CALENDAR" ? "saveBooking" : "upsert",
      domain: domainKey,
      record: record
    });
    this.saveQueue();
    this.flushQueue();
  },

  async flushQueue() {
    if (!this.isConfigured() || this.isSyncing || this.queue.length === 0) {
      this.updateSyncBadge();
      return;
    }
    if (!navigator.onLine) {
      this.updateSyncBadge();
      return;
    }

    this.isSyncing = true;
    this.updateSyncBadge();

    const batch = this.queue.slice();
    try {
      const resp = await fetch(this.cfg.webAppUrl, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({
          pin: this.cfg.pin,
          operations: batch
        })
      });
      const json = await resp.json();
      if (json.ok) {
        const doneIds = new Set(batch.map((b) => b.opId));
        this.queue = this.queue.filter((q) => !doneIds.has(q.opId));
        this.saveQueue();
      }
    } catch (err) {
      console.warn("Offline or sync delayed, keeping items in queue:", err);
    } finally {
      this.isSyncing = false;
      this.updateSyncBadge();
    }
  },

  /**
   * Pulls latest state from Google Sheets so Reception PC & Founder Phone stay identical
   */
  async pullAll(onComplete) {
    if (!this.isConfigured() || !navigator.onLine) {
      this.updateSyncBadge();
      return false;
    }

    // Flush pending local changes BEFORE pulling so local edits are never overwritten
    await this.flushQueue();
    if (this.queue.length > 0) return false;

    try {
      const url = `${this.cfg.webAppUrl}?action=syncAll&pin=${encodeURIComponent(this.cfg.pin)}`;
      const resp = await fetch(url);
      const json = await resp.json();
      if (json.ok && json.data) {
        const d = json.data;
        this.db.clients = d.clients || [];
        this.db.sessions = d.sessions || [];
        this.db.crm = d.crm || [];
        this.db.accounting = d.accounting || [];
        this.db.calendar = d.calendar || [];
        this.db.dayLogs = d.dayLogs || [];
        this.db.contracts = d.contracts || [];
        this.db.googleEvents = d.googleEvents || [];
        this.db.lastSyncedAt = new Date().toISOString();
        this.saveDB();
        this.updateSyncBadge();
        if (typeof onComplete === "function") onComplete();
        return true;
      } else if (json.error === "INVALID_PIN") {
        showToast("Invalid PIN in Connection Settings");
      }
    } catch (err) {
      console.warn("Pull error:", err);
    }
    this.updateSyncBadge();
    return false;
  },

  updateSyncBadge() {
    const dot = document.getElementById("syncDot");
    const txt = document.getElementById("syncText");
    if (!dot || !txt) return;

    dot.classList.remove("pending", "offline");
    if (!this.isConfigured()) {
      dot.classList.add("offline");
      txt.textContent = window.currentLang === "ar" ? "غير مربوط" : "Setup Needed";
    } else if (!navigator.onLine) {
      dot.classList.add("offline");
      txt.textContent = (window.currentLang === "ar" ? "أوفلاين" : "Offline") + (this.queue.length ? ` (${this.queue.length})` : "");
    } else if (this.queue.length > 0 || this.isSyncing) {
      dot.classList.add("pending");
      txt.textContent = (window.currentLang === "ar" ? "جاري المزامنة" : "Syncing") + ` (${this.queue.length})`;
    } else {
      txt.textContent = window.currentLang === "ar" ? "متصل" : "Synced";
    }
  }
};

function loadDB() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    return raw ? { ...DEFAULT_DB, ...JSON.parse(raw) } : { ...DEFAULT_DB };
  } catch {
    return { ...DEFAULT_DB };
  }
}

function loadQueue() {
  try {
    return JSON.parse(localStorage.getItem(QUEUE_KEY) || "[]");
  } catch {
    return [];
  }
}

function loadCfg() {
  try {
    return JSON.parse(localStorage.getItem(CFG_KEY) || '{"webAppUrl":"","pin":""}');
  } catch {
    return { webAppUrl: "", pin: "" };
  }
}

window.addEventListener("online", () => window.SMStore.flushQueue());
window.addEventListener("offline", () => window.SMStore.updateSyncBadge());
