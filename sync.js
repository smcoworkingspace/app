/**
 * S&M Coworking Space — Zero-Lag Offline-First Store + Safe Multi-Device Sync
 */
const STORE_KEY = "sm_coworking_db_v3";
const QUEUE_KEY = "sm_coworking_queue_v3";
const CFG_KEY = "sm_coworking_cfg_v3";
const AUTH_PERSIST_KEY = "sm_auth_persisted_v3";
const DEVICE_ID_KEY = "sm_device_id_v3";

const DEFAULT_DB = {
  clients: [],
  sessions: [],
  crm: [],
  accounting: [],
  calendar: [],
  dayLogs: [],
  contracts: [],       // Finalized WON contracts (synced to Google Sheet)
  draftContracts: [],  // Local/CRM-linked ONGOING & LOST contracts (NOT in Sheet/Accounting)
  googleEvents: [],
  reminders: [],
  lastSyncedAt: null
};

function getOrCreateDeviceId() {
  let id = localStorage.getItem(DEVICE_ID_KEY);
  if (!id) {
    const plat = /Mobi|Android|iPhone/i.test(navigator.userAgent) ? "Mobile" : "Desktop";
    id = `DEV-${plat}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
    localStorage.setItem(DEVICE_ID_KEY, id);
  }
  return id;
}

/**
 * Google Sheets converts "2026-12-30" strings into Date objects ("2026-12-30T00:00:00+02:00")
 * and "10:00" strings into 1899-12-30T10:00:00+02:00. Normalize cleanly!
 */
function normalizeDateOnly(val) {
  if (!val) return "";
  const s = String(val).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  if (/^\d{4}-\d{2}-\d{2}T/.test(s)) {
    const d = new Date(s);
    if (!isNaN(d.getTime())) {
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    }
    return s.slice(0, 10);
  }
  return s;
}

function normalizeTimeOnly(val) {
  if (!val) return "";
  const s = String(val).trim();
  if (/^\d{2}:\d{2}$/.test(s)) return s;
  if (/^\d{4}-\d{2}-\d{2}T/.test(s)) {
    const d = new Date(s);
    if (!isNaN(d.getTime())) {
      return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
    }
  }
  return s;
}

function normalizePulledData(d) {
  const sessions = (d.sessions || []).map((r) => ({ ...r, date: normalizeDateOnly(r.date) }));
  const accounting = (d.accounting || []).map((r) => ({ ...r, date: normalizeDateOnly(r.date) }));
  const calendar = (d.calendar || []).map((r) => ({
    ...r,
    date: normalizeDateOnly(r.date),
    startTime: normalizeTimeOnly(r.startTime),
    endTime: normalizeTimeOnly(r.endTime)
  }));
  const dayLogs = (d.dayLogs || []).map((r) => ({
    ...r,
    date: normalizeDateOnly(r.date),
    startTime: normalizeTimeOnly(r.startTime),
    endTime: normalizeTimeOnly(r.endTime)
  }));
  return {
    clients: d.clients || [],
    sessions,
    crm: d.crm || [],
    accounting,
    calendar,
    dayLogs,
    contracts: d.contracts || [],
    googleEvents: d.googleEvents || []
  };
}

window.SMStore = {
  db: loadDB(),
  queue: loadQueue(),
  cfg: loadCfg(),
  deviceId: getOrCreateDeviceId(),
  isSyncing: false,
  isUnlocked: false,
  syncEpoch: 0,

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

  getPersistedAuth() {
    try {
      return JSON.parse(localStorage.getItem(AUTH_PERSIST_KEY) || "null");
    } catch { return null; }
  },

  /**
   * Restores persistent login on the same device/browser across hard refreshes
   */
  tryRestoreAuth() {
    const saved = this.getPersistedAuth();
    const url = this.getWebAppUrl();
    if (saved && saved.pin && saved.staff && url) {
      this.isUnlocked = true;
      return saved;
    }
    return null;
  },

  async verifyAndUnlock(urlInput, pinInput, staffName) {
    const url = (urlInput || this.getWebAppUrl()).trim();
    const pin = (pinInput || "").trim();
    const staff = (staffName || "").trim();

    if (!url) return { ok: false, error: "Backend Web App URL is required." };
    if (!pin) return { ok: false, error: "Passcode is required." };
    if (!staff) return { ok: false, error: "Staff name is required." };

    const pinHash = await this.hashPin(pin);

    if (navigator.onLine) {
      try {
        const resp = await fetch(`${url}?action=ping&pin=${encodeURIComponent(pin)}`);
        const json = await resp.json();
        if (!json.ok) {
          return { ok: false, error: json.error === "INVALID_PIN" ? "Incorrect passcode." : (json.error || "Connection failed.") };
        }
      } catch (err) {
        if (!(this.cfg.pinHash && this.cfg.pinHash === pinHash)) {
          return { ok: false, error: "Cannot reach Google Apps Script. Check URL or internet." };
        }
      }
    } else {
      if (!(this.cfg.pinHash && this.cfg.pinHash === pinHash)) {
        return { ok: false, error: "Offline: first-time login requires internet." };
      }
    }

    this.cfg = { webAppUrl: url, pinHash };
    localStorage.setItem(CFG_KEY, JSON.stringify(this.cfg));
    localStorage.setItem(AUTH_PERSIST_KEY, JSON.stringify({
      pin,
      staff,
      deviceId: this.deviceId,
      unlockedAt: new Date().toISOString()
    }));
    this.isUnlocked = true;
    return { ok: true, pin, staff };
  },

  clearPersistedAuth() {
    this.isUnlocked = false;
    localStorage.removeItem(AUTH_PERSIST_KEY);
  },

  /**
   * Local-only mutation (never pushed to Google Sheets—used for Draft/Ongoing/Lost Contracts)
   */
  upsertLocalOnly(dbField, idKey, record) {
    record.updatedAt = new Date().toISOString();
    const list = this.db[dbField];
    const idx = list.findIndex((r) => String(r[idKey]) === String(record[idKey]));
    if (idx >= 0) list[idx] = { ...list[idx], ...record };
    else list.unshift(record);
    this.saveDB();
  },

  /**
   * Instant local write + non-blocking background queue push to Google Sheets
   */
  upsert(domainKey, dbField, idKey, record) {
    if (!this.isUnlocked) return;
    this.syncEpoch++;
    record.updatedAt = new Date().toISOString();
    const list = this.db[dbField];
    const idx = list.findIndex((r) => String(r[idKey]) === String(record[idKey]));
    if (idx >= 0) list[idx] = { ...list[idx], ...record };
    else list.unshift(record);
    this.saveDB();

    // Deduplicate queued ops for the same record ID so queue stays fast and minimal
    const recId = String(record[idKey]);
    this.queue = this.queue.filter((q) => !(q.domain === domainKey && String(q.record?.[idKey]) === recId));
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
    const auth = this.getPersistedAuth();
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
      console.warn("Background flush deferred:", err);
    } finally {
      this.isSyncing = false;
      this.updateSyncBadge();
    }
  },

  mergeList(localList, remoteList, idKey, domainKey) {
    const queuedIds = new Set(
      this.queue.filter((q) => q.domain === domainKey).map((q) => String(q.record?.[idKey] || ""))
    );
    const map = new Map();

    // Seed with remote rows
    remoteList.forEach((r) => {
      const id = String(r[idKey] || "");
      if (id) map.set(id, r);
    });

    // Preserve local rows that are queued OR strictly newer than remote
    localList.forEach((loc) => {
      const id = String(loc[idKey] || "");
      if (!id) return;
      const rem = map.get(id);
      if (queuedIds.has(id) || !rem) {
        // Keep local if queued or newly written locally
        if (queuedIds.has(id)) map.set(id, loc);
      } else {
        const tLoc = Date.parse(loc.updatedAt || 0) || 0;
        const tRem = Date.parse(rem.updatedAt || 0) || 0;
        if (tLoc > tRem) map.set(id, loc);
      }
    });

    return Array.from(map.values());
  },

  async pullAll(onComplete) {
    const auth = this.getPersistedAuth();
    const url = this.getWebAppUrl();
    if (!this.isUnlocked || !auth || !url || !navigator.onLine) {
      this.updateSyncBadge();
      return false;
    }

    await this.flushQueue();
    if (this.queue.length > 0) return false;

    const epochAtStart = this.syncEpoch;
    try {
      const resp = await fetch(`${url}?action=syncAll&pin=${encodeURIComponent(auth.pin)}`);
      const json = await resp.json();

      // Discard stale network response if user performed any local edit while fetch was in flight
      if (epochAtStart !== this.syncEpoch) return false;

      if (json.ok && json.data) {
        const norm = normalizePulledData(json.data);
        this.db.clients = this.mergeList(this.db.clients, norm.clients, "clientId", "CLIENTS");
        this.db.sessions = this.mergeList(this.db.sessions, norm.sessions, "sessionId", "SESSIONS");
        this.db.crm = this.mergeList(this.db.crm, norm.crm, "leadId", "CRM");
        this.db.accounting = this.mergeList(this.db.accounting, norm.accounting, "txId", "ACCOUNTING");
        this.db.calendar = this.mergeList(this.db.calendar, norm.calendar, "bookingId", "CALENDAR");
        this.db.dayLogs = this.mergeList(this.db.dayLogs, norm.dayLogs, "date", "DAY_LOGS");
        this.db.contracts = this.mergeList(this.db.contracts, norm.contracts, "contractId", "CONTRACTS");
        this.db.googleEvents = norm.googleEvents;
        this.db.lastSyncedAt = new Date().toISOString();

        // Sync draft contracts embedded in CRM leads across devices without putting them in Contracts Sheet
        const syncedDrafts = [];
        this.db.crm.forEach((lead) => {
          if (lead.notes && String(lead.notes).startsWith("CONTRACT_JSON:")) {
            try {
              const cObj = JSON.parse(String(lead.notes).slice("CONTRACT_JSON:".length));
              if (cObj && cObj.contractId && cObj.status !== "WON") syncedDrafts.push(cObj);
            } catch { /* ignore */ }
          }
        });
        if (syncedDrafts.length > 0) {
          const dMap = new Map(this.db.draftContracts.map((c) => [c.contractId, c]));
          syncedDrafts.forEach((c) => {
            const existing = dMap.get(c.contractId);
            if (!existing || (Date.parse(c.updatedAt || 0) > Date.parse(existing.updatedAt || 0))) {
              dMap.set(c.contractId, c);
            }
          });
          this.db.draftContracts = Array.from(dMap.values());
        }

        this.saveDB();
        this.updateSyncBadge();
        if (typeof onComplete === "function") onComplete();
        return true;
      }
    } catch (err) {
      console.warn("Background pull deferred:", err);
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
      txt.textContent = (window.currentLang === "ar" ? "مزامنة" : "Syncing") + ` (${this.queue.length})`;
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
