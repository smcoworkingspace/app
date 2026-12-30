/**
 * S&M Coworking Space — Authenticated Offline-First Store + Multi-Device Sync
 */
const STORE_KEY = "sm_coworking_db_v2";
const QUEUE_KEY = "sm_coworking_queue_v2";
const CFG_KEY = "sm_coworking_cfg_v2";
const SESSION_AUTH_KEY = "sm_session_unlocked_v2";

const DEFAULT_DB = {
  clients: [],
  sessions: [],
  crm: [],
  accounting: [],
  calendar: [],
  dayLogs: [],
  contracts: [],
  googleEvents: [],
  reminders: [],
  lastSyncedAt: null
};

window.SMStore = {
  db: loadDB(),
  queue: loadQueue(),
  cfg: loadCfg(),
  isSyncing: false,
  isUnlocked: false,

  getWebAppUrl() {
    return (window.SM_CONFIG && window.SM_CONFIG.WEB_APP_URL) || this.cfg.webAppUrl || "";
  },

  saveDB() {
    localStorage.setItem(STORE_KEY, JSON.stringify(this.db));
  },

  saveQueue() {
    localStorage.setItem(QUEUE_KEY, JSON.stringify(this.queue));
    this.updateSyncBadge();
  },

  async hashPin(pin) {
    const enc = new TextEncoder().encode("SM_SALT_" + pin);
    const buf = await crypto.subtle.digest("SHA-256", enc);
    return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
  },

  async verifyAndUnlock(urlInput, pinInput, staffName) {
    const url = (urlInput || this.getWebAppUrl()).trim();
    const pin = (pinInput || "").trim();
    const staff = (staffName || "").trim();

    if (!url) return { ok: false, error: "Backend Web App URL is required." };
    if (!pin) return { ok: false, error: "Workspace passcode is required." };
    if (!staff) return { ok: false, error: "Please enter your Staff Name." };

    const pinHash = await this.hashPin(pin);

    if (navigator.onLine) {
      try {
        const resp = await fetch(`${url}?action=ping&pin=${encodeURIComponent(pin)}`);
        const json = await resp.json();
        if (!json.ok) {
          return { ok: false, error: json.error === "INVALID_PIN" ? "Incorrect workspace passcode." : (json.error || "Connection failed.") };
        }
      } catch (err) {
        // Allow offline unlock ONLY if previously verified with matching cached pinHash
        if (!(this.cfg.pinHash && this.cfg.pinHash === pinHash)) {
          return { ok: false, error: "Cannot reach Google Apps Script. Check URL or internet." };
        }
      }
    } else {
      if (!(this.cfg.pinHash && this.cfg.pinHash === pinHash)) {
        return { ok: false, error: "Offline: first-time verification requires internet." };
      }
    }

    this.cfg = { webAppUrl: url, pinHash };
    localStorage.setItem(CFG_KEY, JSON.stringify(this.cfg));
    sessionStorage.setItem(SESSION_AUTH_KEY, JSON.stringify({ pin, staff }));
    this.isUnlocked = true;
    return { ok: true, pin, staff };
  },

  getSessionAuth() {
    try {
      return JSON.parse(sessionStorage.getItem(SESSION_AUTH_KEY) || "null");
    } catch {
      return null;
    }
  },

  lockWorkspace() {
    this.isUnlocked = false;
    sessionStorage.removeItem(SESSION_AUTH_KEY);
  },

  upsert(domainKey, dbField, idKey, record) {
    if (!this.isUnlocked) return;
    record.updatedAt = new Date().toISOString();
    const list = this.db[dbField];
    const idx = list.findIndex((r) => String(r[idKey]) === String(record[idKey]));
    if (idx >= 0) list[idx] = { ...list[idx], ...record };
    else list.unshift(record);
    this.saveDB();

    this.queue.push({
      opId: "OP-" + Date.now() + "-" + Math.random().toString(36).slice(2, 6),
      action: domainKey === "CALENDAR" ? "saveBooking" : "upsert",
      domain: domainKey,
      record
    });
    this.saveQueue();
    this.flushQueue();
  },

  async flushQueue() {
    const auth = this.getSessionAuth();
    const url = this.getWebAppUrl();
    if (!this.isUnlocked || !auth || !url || this.isSyncing || this.queue.length === 0 || !navigator.onLine) {
      this.updateSyncBadge();
      return;
    }

    this.isSyncing = true;
    this.updateSyncBadge();
    const batch = this.queue.slice();
    try {
      const resp = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({ pin: auth.pin, operations: batch })
      });
      const json = await resp.json();
      if (json.ok) {
        const doneIds = new Set(batch.map((b) => b.opId));
        this.queue = this.queue.filter((q) => !doneIds.has(q.opId));
        this.saveQueue();
      }
    } catch (err) {
      console.warn("Queue flush deferred:", err);
    } finally {
      this.isSyncing = false;
      this.updateSyncBadge();
    }
  },

  async pullAll(onComplete) {
    const auth = this.getSessionAuth();
    const url = this.getWebAppUrl();
    if (!this.isUnlocked || !auth || !url || !navigator.onLine) {
      this.updateSyncBadge();
      return false;
    }

    await this.flushQueue();
    if (this.queue.length > 0) return false;

    try {
      const resp = await fetch(`${url}?action=syncAll&pin=${encodeURIComponent(auth.pin)}`);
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
    if (!navigator.onLine) {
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
  } catch { return { ...DEFAULT_DB }; }
}
function loadQueue() {
  try { return JSON.parse(localStorage.getItem(QUEUE_KEY) || "[]"); } catch { return []; }
}
function loadCfg() {
  try { return JSON.parse(localStorage.getItem(CFG_KEY) || '{"webAppUrl":"","pinHash":""}'); } catch { return { webAppUrl: "", pinHash: "" }; }
}

window.addEventListener("online", () => window.SMStore.flushQueue());
window.addEventListener("offline", () => window.SMStore.updateSyncBadge());
