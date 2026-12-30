/**
 * S&M Coworking Space — Main Application Controller (v3)
 */

const DRINK_MENU = [
  { id: "water", nameAr: "مياه", nameEn: "Water", price: 10 },
  { id: "tea", nameAr: "شاي", nameEn: "Tea", price: 20 },
  { id: "coffee", nameAr: "قهوة", nameEn: "Coffee", price: 25 },
  { id: "green_tea", nameAr: "شاي أخضر", nameEn: "Green Tea", price: 20 },
  { id: "nescafe", nameAr: "نسكافيه", nameEn: "Nescafe", price: 20 },
  { id: "hibiscus", nameAr: "كركديه", nameEn: "Hibiscus", price: 20 },
  { id: "mint_tea", nameAr: "شاي بالنعناع", nameEn: "Mint Tea", price: 20 }
];

const OUT_CATEGORIES = [
  { val: "مشتريات وتشغيل", en: "Purchases & Operations" },
  { val: "مشروبات وضيافة", en: "Drinks & Hospitality" },
  { val: "كهرباء ومرافق", en: "Electricity & Utilities" },
  { val: "إيجار", en: "Rent" },
  { val: "رواتب وأجور", en: "Salaries & Wages" },
  { val: "سلفة", en: "Staff Advance" },
  { val: "مواصلات", en: "Transportation" },
  { val: "صيانة", en: "Maintenance" },
  { val: "تسويق وإعلان", en: "Marketing & Ads" },
  { val: "أخرى", en: "Other" }
];

const IN_CATEGORIES = [
  { val: "Overdue Payment", ar: "تحصيل متأخرات" },
  { val: "Deposit", ar: "عربون / مقدم حجز" },
  { val: "New Money", ar: "إيداع رأس مال / تمويل" },
  { val: "Gift", ar: "هدية / دعم" },
  { val: "Other", ar: "أخرى" }
];

const state = {
  activeTab: "overview",
  overviewPeriod: "today",
  countupPlayedOnce: false,
  selectedLeadId: null,
  selectedContractId: null,
  crmStage: "ONGOING",
  accTypeFilter: "ALL",
  calYear: new Date().getFullYear(),
  calMonth: new Date().getMonth(),
  highlightedSessionId: null,
  currentOperator: "",
  syncTimer: null,
  bannerTimer: null
};

/* ---------------- Core Helpers ---------------- */
function escHtml(str) {
  return String(str ?? "").replace(/[&<>"']/g, (c) => (
    { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]
  ));
}

function todayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function nowTimeHM() {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

function formatTimeHM(isoStr) {
  if (!isoStr) return "—";
  const d = new Date(isoStr);
  if (isNaN(d.getTime())) return String(isoStr);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

function timeAgoText(isoStr) {
  if (!isoStr) return "—";
  const ms = Date.now() - new Date(isoStr).getTime();
  if (isNaN(ms) || ms < 0) return "just now";
  const mins = Math.floor(ms / 60000);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 48) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

function genId(prefix) {
  return `${prefix}-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`;
}

function safeParseDrinks(drinksJson) {
  if (Array.isArray(drinksJson)) return drinksJson;
  try {
    const arr = JSON.parse(drinksJson || "[]");
    return Array.isArray(arr) ? arr : [];
  } catch { return []; }
}

function showToast(msg) {
  const c = document.getElementById("toastContainer");
  if (!c) return;
  const el = document.createElement("div");
  el.className = "toast";
  el.textContent = msg;
  c.appendChild(el);
  setTimeout(() => el.remove(), 3800);
}

/* ---------------- iPhone-Style Floating Dynamic Banner ---------------- */
function showDynamicBanner(title, sub, onClickFn) {
  const el = document.getElementById("dynamicBanner");
  if (!el) return;
  document.getElementById("dynamicBannerTitle").textContent = title;
  document.getElementById("dynamicBannerSub").textContent = sub || "";

  el.classList.remove("hidden");
  clearTimeout(state.bannerTimer);
  state.bannerTimer = setTimeout(() => el.classList.add("hidden"), 4000);

  document.getElementById("dynamicBannerClick").onclick = () => {
    el.classList.add("hidden");
    clearTimeout(state.bannerTimer);
    if (typeof onClickFn === "function") onClickFn();
  };
  document.getElementById("dynamicBannerClose").onclick = (e) => {
    e.stopPropagation();
    el.classList.add("hidden");
    clearTimeout(state.bannerTimer);
  };
}

function openModal(title, html) {
  document.getElementById("modalTitle").textContent = title;
  document.getElementById("modalBody").innerHTML = html;
  document.getElementById("modalBackdrop").classList.remove("hidden");
}

function closeModal() {
  document.getElementById("modalBackdrop").classList.add("hidden");
}

function animateNumber(el, target, useCountUp) {
  if (!el) return;
  const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!useCountUp || prefersReduced) {
    el.textContent = Math.round(target).toLocaleString();
    return;
  }
  const duration = 1100;
  const start = performance.now();
  function tick(now) {
    const p = Math.min(1, (now - start) / duration);
    const eased = 1 - Math.pow(1 - p, 3);
    el.textContent = Math.round(target * eased).toLocaleString();
    if (p < 1) requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}

/* ---------------- Day Log, Auto 10:00 AM Open & Device Tracking ---------------- */
function parseDayMeta(dayLog) {
  if (!dayLog || !dayLog.notes) {
    return { activeStaff: dayLog?.staffName || "", actualLoginTime: "", handovers: [], textNotes: "" };
  }
  try {
    const parsed = JSON.parse(dayLog.notes);
    if (parsed && typeof parsed === "object" && "activeStaff" in parsed) {
      return {
        activeStaff: parsed.activeStaff || dayLog.staffName || "",
        actualLoginTime: parsed.actualLoginTime || "",
        handovers: Array.isArray(parsed.handovers) ? parsed.handovers : [],
        textNotes: parsed.textNotes || ""
      };
    }
  } catch { /* plain text fallback */ }
  return { activeStaff: dayLog.staffName || "", actualLoginTime: "", handovers: [], textNotes: String(dayLog.notes) };
}

function getActiveStaffInCharge() {
  const todayLog = SMStore.db.dayLogs.find((d) => d.date === todayISO());
  if (todayLog) {
    const meta = parseDayMeta(todayLog);
    if (meta.activeStaff) return meta.activeStaff;
  }
  return state.currentOperator || "Staff";
}

function ensureTodayOpenDay(loggedInStaff) {
  const today = todayISO();
  let todayLog = SMStore.db.dayLogs.find((d) => d.date === today);

  if (!todayLog) {
    const meta = {
      activeStaff: loggedInStaff,
      actualLoginTime: nowTimeHM(),
      handovers: [{
        type: "OPEN",
        staff: loggedInStaff,
        deviceId: SMStore.deviceId,
        at: new Date().toISOString()
      }],
      textNotes: ""
    };
    todayLog = {
      date: today,
      startTime: "10:00",
      endTime: "",
      expectedCash: getExpectedCashBalanceUpTo(today),
      countedCash: 0,
      discrepancy: 0,
      status: "OPEN",
      staffName: loggedInStaff,
      notes: JSON.stringify(meta)
    };
    SMStore.upsert("DAY_LOGS", "dayLogs", "date", todayLog);
  } else {
    const meta = parseDayMeta(todayLog);
    // Record login if accessed from a DIFFERENT device not yet logged today
    const knownDevice = meta.handovers.some((h) => h.deviceId === SMStore.deviceId);
    if (!knownDevice && todayLog.status === "OPEN") {
      meta.handovers.push({
        type: "DEVICE_LOGIN",
        staff: loggedInStaff,
        deviceId: SMStore.deviceId,
        at: new Date().toISOString()
      });
      todayLog.notes = JSON.stringify(meta);
      SMStore.upsert("DAY_LOGS", "dayLogs", "date", todayLog);
    }
  }

  const lbl = document.getElementById("activeStaffLabel");
  if (lbl) lbl.textContent = getActiveStaffInCharge();
}

function openShiftSwapModal() {
  const today = todayISO();
  const todayLog = SMStore.db.dayLogs.find((d) => d.date === today);
  const currentInCharge = getActiveStaffInCharge();

  openModal(window.currentLang === "ar" ? "تبديل الوردية" : "Swap Shift & Handover", `
    <p class="muted-text" style="margin-top:0;">
      Currently in charge: <strong>${escHtml(currentInCharge)}</strong>.
      Enter incoming staff name and passcode to transfer shift control.
    </p>
    <div class="form-grid">
      <div class="form-full">
        <label class="field-label">Incoming Staff Name *</label>
        <input type="text" id="swapIncomingName" class="field-input" placeholder="e.g. Omar / Sara" />
      </div>
      <div class="form-full">
        <label class="field-label">Workspace Passcode *</label>
        <input type="password" id="swapPinConfirm" class="field-input" placeholder="••••" />
      </div>
      <div class="form-full">
        <button class="btn btn-primary btn-full" id="confirmSwapBtn">Confirm Handover</button>
      </div>
    </div>
  `);

  document.getElementById("confirmSwapBtn").onclick = async () => {
    const newName = document.getElementById("swapIncomingName").value.trim();
    const pin = document.getElementById("swapPinConfirm").value.trim();
    if (!newName || !pin) return showToast("Enter incoming name and passcode.");

    const res = await SMStore.verifyAndUnlock(null, pin, newName);
    if (!res.ok) return showToast(res.error || "Incorrect passcode.");

    state.currentOperator = newName;
    const baseLog = todayLog || {
      date: today, startTime: "10:00", endTime: "", expectedCash: getExpectedCashBalanceUpTo(today),
      countedCash: 0, discrepancy: 0, status: "OPEN", staffName: newName, notes: ""
    };
    const meta = parseDayMeta(baseLog);
    const prevStaff = meta.activeStaff || baseLog.staffName || "Previous";
    meta.handovers.push({
      type: "SWAP",
      from: prevStaff,
      to: newName,
      deviceId: SMStore.deviceId,
      at: new Date().toISOString(),
      cashAtHandover: getExpectedCashBalanceUpTo(today)
    });
    meta.activeStaff = newName;

    SMStore.upsert("DAY_LOGS", "dayLogs", "date", {
      ...baseLog,
      status: "OPEN",
      staffName: newName,
      notes: JSON.stringify(meta)
    });

    pushNotification({
      id: genId("NTF"),
      title: `Shift Handover: ${prevStaff} → ${newName}`,
      note: `Drawer Cash: ${getExpectedCashBalanceUpTo(today).toLocaleString()} EGP`,
      targetTab: "overview",
      dueAt: new Date().toISOString()
    });

    document.getElementById("activeStaffLabel").textContent = newName;
    closeModal();
    renderAll();
    openHandoverBriefingModal(newName, prevStaff);
  };
}

function openHandoverBriefingModal(forStaff = getActiveStaffInCharge(), fromStaff = "") {
  const today = todayISO();
  const todayClosed = SMStore.db.sessions.filter((s) => s.status === "CLOSED" && s.date === today);
  const active = SMStore.db.sessions.filter((s) => s.status === "ACTIVE");
  const todayAcc = SMStore.db.accounting.filter((tx) => tx.date === today);

  const inToday = todayAcc.filter((t) => t.type === "IN").reduce((s, t) => s + Number(t.amount || 0), 0);
  const outToday = todayAcc.filter((t) => t.type === "OUT").reduce((s, t) => s + Number(t.amount || 0), 0);
  const cashDrawer = getExpectedCashBalanceUpTo(today);

  const activeRows = active.map((s) => {
    const calc = calculateSessionPrice(s, new Date());
    const mins = Math.max(0, Math.round((Date.now() - new Date(s.checkIn).getTime()) / 60000));
    const totalOwed = calc.spaceTotal + Number(s.drinksTotal || 0);
    return `
      <tr>
        <td><strong>${escHtml(s.clientName)}</strong></td>
        <td>${escHtml(s.space)}${s.seatNumber ? " #" + escHtml(s.seatNumber) : ""}</td>
        <td>${formatTimeHM(s.checkIn)} (${Math.floor(mins / 60)}h ${mins % 60}m)</td>
        <td><strong>${totalOwed} EGP</strong></td>
      </tr>
    `;
  }).join("");

  openModal(fromStaff ? `Shift Briefing — ${forStaff}` : `Day Briefing (${today})`, `
    ${fromStaff ? `<div class="status-chip chip-green" style="margin-bottom:12px;">Handover: ${escHtml(fromStaff)} → ${escHtml(forStaff)}</div>` : ""}
    <div class="kpi-grid" style="grid-template-columns:repeat(3,1fr); gap:12px; margin-bottom:14px;">
      <div>
        <span class="tiny-label">DRAWER CASH</span>
        <div class="kpi-num" style="font-size:24px;">${cashDrawer.toLocaleString()}</div> <span class="kpi-unit">EGP</span>
      </div>
      <div>
        <span class="tiny-label">TODAY IN / OUT</span>
        <div class="kpi-num" style="font-size:24px;">+${inToday.toLocaleString()}</div>
        <div class="muted-text">Out: -${outToday.toLocaleString()} EGP</div>
      </div>
      <div>
        <span class="tiny-label">CLOSED / ACTIVE</span>
        <div class="kpi-num" style="font-size:24px;">${todayClosed.length} / ${active.length}</div>
      </div>
    </div>
    <div class="hairline" style="margin:12px 0;"></div>
    <span class="tiny-label" style="margin-bottom:6px;">ACTIVE CLIENTS &amp; OWED SO FAR</span>
    ${active.length === 0
      ? `<div class="muted-text">No active clients checked in right now.</div>`
      : `<div class="table-wrap"><table class="clean-table">
          <thead><tr><th>Client</th><th>Space</th><th>Since</th><th>Owed</th></tr></thead>
          <tbody>${activeRows}</tbody>
        </table></div>`
    }
    <div style="margin-top:16px; display:flex; justify-content:flex-end;">
      <button class="btn btn-primary btn-sm" onclick="closeModal()">Close</button>
    </div>
  `);
}

/* ---------------- Pricing Engine (No Upstairs, 15m Rule, 10 PM Overnight Split) ---------------- */
function calcBillableHours(minutes) {
  if (minutes <= 60) return 1;
  const fullHours = Math.floor(minutes / 60);
  const rem = minutes % 60;
  return rem > 15 ? fullHours + 1 : fullHours;
}

function priceSegment(space, hours, isStudent, groupSize) {
  if (space === "COMMON") {
    if (isStudent) return hours >= 4 ? 100 : hours * 30;
    return hours >= 4 ? 120 : hours * 35;
  }
  if (space === "MEETING_ROOM" || space === "CLASSROOM") {
    const rate = Number(groupSize || 1) >= 6 ? 200 : 100;
    return hours * rate;
  }
  if (space === "AUDITORIUM") return hours * 300;
  return 0;
}

function calculateSessionPrice(session, checkOutDate = new Date()) {
  const start = new Date(session.checkIn);
  const end = checkOutDate > start ? checkOutDate : new Date(start.getTime() + 60000);

  const closingBoundary = new Date(start);
  closingBoundary.setHours(22, 0, 0, 0);

  const segments = [];
  if (start < closingBoundary && end > closingBoundary) {
    const mins1 = Math.max(1, Math.round((closingBoundary - start) / 60000));
    const mins2 = Math.max(1, Math.round((end - closingBoundary) / 60000));
    const h1 = calcBillableHours(mins1);
    const h2 = calcBillableHours(mins2);
    segments.push({ label: "Day 1 (Before 10 PM)", hours: h1, cost: priceSegment(session.space, h1, session.isStudent, session.groupSize) });
    segments.push({ label: "New Day (After 10 PM)", hours: h2, cost: priceSegment(session.space, h2, session.isStudent, session.groupSize) });
  } else {
    const mins = Math.max(1, Math.round((end - start) / 60000));
    const h = calcBillableHours(mins);
    segments.push({ label: "Standard", hours: h, cost: priceSegment(session.space, h, session.isStudent, session.groupSize) });
  }

  return {
    totalHours: segments.reduce((a, b) => a + b.hours, 0),
    spaceTotal: segments.reduce((a, b) => a + b.cost, 0),
    closingSplitApplied: segments.length > 1,
    segments
  };
}

function pickRandomFreeSeat() {
  const occupied = new Set(
    SMStore.db.sessions.filter((s) => s.status === "ACTIVE" && s.space === "COMMON" && s.seatNumber).map((s) => Number(s.seatNumber))
  );
  const free = [];
  for (let i = 1; i <= 24; i++) {
    if (!occupied.has(i)) free.push(i);
  }
  if (free.length === 0) return 1;
  return free[Math.floor(Math.random() * free.length)];
}

/* ---------------- Tab Navigation ---------------- */
function switchTab(tabName) {
  state.activeTab = tabName;
  document.querySelectorAll(".nav-tab").forEach((b) => b.classList.toggle("active", b.dataset.tab === tabName));
  document.querySelectorAll(".tab-panel").forEach((p) => p.classList.toggle("active", p.id === `tab-${tabName}`));

  if (tabName === "live") {
    if (!window.SMMap3D.initialized) {
      window.SMMap3D.init("map3dContainer", {
        onFreeClick: (space, seatNumber) => openCheckInModal(space, seatNumber),
        onOccupiedClick: (session) => openActiveTabModal(session.sessionId)
      });
    }
    setTimeout(() => {
      window.SMMap3D.resize();
      renderLive();
    }, 50);
  }
  renderAll();
}

/* ---------------- Overview & Cash Discrepancy Blocker ---------------- */
function getOverviewDateBounds() {
  const today = new Date();
  const fmt = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  if (state.overviewPeriod === "today") return [fmt(today), fmt(today)];
  if (state.overviewPeriod === "yesterday") {
    const y = new Date(today);
    y.setDate(y.getDate() - 1);
    return [fmt(y), fmt(y)];
  }
  if (state.overviewPeriod === "week") {
    const w = new Date(today);
    w.setDate(w.getDate() - 6);
    return [fmt(w), fmt(today)];
  }
  if (state.overviewPeriod === "month") {
    return [`${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-01`, fmt(today)];
  }
  return [document.getElementById("ovFromDate").value || fmt(today), document.getElementById("ovToDate").value || fmt(today)];
}

function getExpectedCashBalanceUpTo(dateStr = null) {
  return SMStore.db.accounting.reduce((sum, tx) => {
    if (tx.method !== "CASH") return sum;
    if (dateStr && String(tx.date) > dateStr) return sum;
    const amt = Number(tx.amount || 0);
    return tx.type === "IN" ? sum + amt : sum - amt;
  }, 0);
}

function renderOverview() {
  const [fromD, toD] = getOverviewDateBounds();
  const sessionsInRange = SMStore.db.sessions.filter((s) => s.date >= fromD && s.date <= toD);
  const closedSessions = sessionsInRange.filter((s) => s.status === "CLOSED");
  const activeSessions = SMStore.db.sessions.filter((s) => s.status === "ACTIVE");
  const accInRange = SMStore.db.accounting.filter((tx) => tx.date >= fromD && tx.date <= toD);

  const revenue = accInRange.filter((t) => t.type === "IN").reduce((s, t) => s + Number(t.amount || 0), 0);
  const expenses = accInRange.filter((t) => t.type === "OUT").reduce((s, t) => s + Number(t.amount || 0), 0);
  const uniqueCustomers = new Set(sessionsInRange.map((s) => s.clientId)).size;
  const drawerNow = getExpectedCashBalanceUpTo(todayISO());

  const liveSpaceOwed = activeSessions.reduce((sum, s) => sum + calculateSessionPrice(s, new Date()).spaceTotal, 0);
  const liveDrinksOwed = activeSessions.reduce((sum, s) => sum + Number(s.drinksTotal || 0), 0);
  const liveOwedTotal = liveSpaceOwed + liveDrinksOwed;

  const crmLeads = SMStore.db.crm;
  const wonCount = crmLeads.filter((l) => l.stage === "WON").length;
  const winRate = crmLeads.length ? Math.round((wonCount / crmLeads.length) * 100) : 0;

  const playAnim = !state.countupPlayedOnce;
  animateNumber(document.querySelector('[data-countup="ovRevenue"]'), revenue, playAnim);
  animateNumber(document.querySelector('[data-countup="ovCustomers"]'), uniqueCustomers, playAnim);
  animateNumber(document.querySelector('[data-countup="ovNet"]'), drawerNow, playAnim);
  animateNumber(document.querySelector('[data-countup="ovWinRate"]'), winRate, playAnim);
  state.countupPlayedOnce = true;

  document.getElementById("ovRevenueSplit").textContent = `${closedSessions.length} closed • +${liveOwedTotal.toLocaleString()} EGP active`;
  document.getElementById("ovActiveNow").textContent = `${activeSessions.length} checked in now`;
  document.getElementById("ovExpensesNote").textContent = `Period Net: ${(revenue - expenses).toLocaleString()} EGP`;
  document.getElementById("ovCrmNote").textContent = `${wonCount} won / ${crmLeads.length} leads`;
  document.getElementById("ovLiveOwedBanner").textContent = activeSessions.length
    ? `${activeSessions.length} open tabs (${liveOwedTotal.toLocaleString()} EGP accrued)`
    : "No active tabs";

  // Funnel
  const contacted = crmLeads.filter((l) => Number(l.contactCount || 0) > 0).length;
  const ongoing = crmLeads.filter((l) => l.stage === "ONGOING").length;
  const steps = [
    { val: crmLeads.length, lbl: window.currentLang === "ar" ? "عملاء محتملون" : "Leads" },
    { val: contacted, lbl: window.currentLang === "ar" ? "تم التواصل" : "Contacted" },
    { val: ongoing, lbl: window.currentLang === "ar" ? "جاري" : "Ongoing" },
    { val: wonCount, lbl: window.currentLang === "ar" ? "تم الاتفاق" : "Won" },
    { val: uniqueCustomers, lbl: window.currentLang === "ar" ? "زيارات" : "Served" }
  ];
  document.getElementById("overviewFunnel").innerHTML = steps.map((st) => `
    <div class="funnel-step">
      <div class="funnel-dot"></div>
      <div class="funnel-val">${st.val}</div>
      <div class="funnel-lbl">${st.lbl}</div>
    </div>
  `).join("");

  // Space & Cafeteria Breakdown (Both Paid + Live Open Drinks!)
  const bySpace = {};
  let paidDrinksSum = 0;
  closedSessions.forEach((s) => {
    bySpace[s.space] = (bySpace[s.space] || 0) + Number(s.spaceTotal || 0);
    paidDrinksSum += Number(s.drinksTotal || 0);
  });
  const virtualOfficeRev = accInRange
    .filter((t) => t.type === "IN" && String(t.category).includes("Virtual Office"))
    .reduce((s, t) => s + Number(t.amount || 0), 0);

  const spaceRows = Object.entries(bySpace).map(([k, v]) => `
    <div class="clean-row">
      <span class="clean-row-main">${escHtml(k)}</span>
      <strong>${v.toLocaleString()} EGP</strong>
    </div>
  `).join("") + (virtualOfficeRev > 0 ? `
    <div class="clean-row">
      <span class="clean-row-main">Virtual Office Contracts</span>
      <strong>${virtualOfficeRev.toLocaleString()} EGP</strong>
    </div>
  ` : "") + `
    <div class="clean-row">
      <div>
        <div class="clean-row-main">Cafeteria / Kitchen (Paid)</div>
        ${liveDrinksOwed > 0 ? `<div class="clean-row-sub">+${liveDrinksOwed.toLocaleString()} EGP on active open tabs</div>` : ""}
      </div>
      <strong>${paidDrinksSum.toLocaleString()} EGP</strong>
    </div>
  `;
  document.getElementById("ovSpaceBreakdown").innerHTML = spaceRows;

  // Unified Activity & Multi-Device Logins Stream
  const stream = [];
  sessionsInRange.slice(0, 10).forEach((s) => {
    stream.push({
      ts: s.checkOut || s.checkIn,
      title: s.status === "ACTIVE" ? `Checked In: ${s.clientName} (${s.space})` : `Closed: ${s.clientName}`,
      sub: `${formatTimeHM(s.checkIn)}${s.checkOut ? " → " + formatTimeHM(s.checkOut) : ""} • ${s.staffName || ""}`,
      badge: s.status === "ACTIVE" ? `<span class="status-chip chip-green">LIVE</span>` : `<strong>${Number(s.finalTotal || 0).toLocaleString()} EGP</strong>`
    });
  });

  accInRange.filter((t) => !t.linkedRefId).slice(0, 8).forEach((tx) => {
    stream.push({
      ts: tx.timestamp,
      title: `${tx.type === "IN" ? "In" : "Out"}: ${tx.category}`,
      sub: `${tx.details || tx.method} • ${tx.staffName}`,
      badge: `<span class="status-chip ${tx.type === "IN" ? "chip-green" : "chip-red"}">${tx.type === "IN" ? "+" : "-"}${Number(tx.amount).toLocaleString()} EGP</span>`
    });
  });

  const todayLog = SMStore.db.dayLogs.find((d) => d.date === todayISO());
  if (todayLog) {
    const meta = parseDayMeta(todayLog);
    meta.handovers.forEach((h) => {
      stream.push({
        ts: h.at,
        title: h.type === "SWAP" ? `Shift Swap: ${h.from} → ${h.to}` : `${h.type}: ${h.staff}`,
        sub: h.deviceId ? `Device ${h.deviceId}` : "",
        badge: `<span class="status-chip chip-slate">${escHtml(h.type)}</span>`
      });
    });
  }

  stream.sort((a, b) => String(b.ts).localeCompare(String(a.ts)));

  document.getElementById("ovRecentActivity").innerHTML = stream.length === 0
    ? `<div class="empty-state">No activity yet in this period.</div>`
    : stream.slice(0, 8).map((it) => `
      <div class="clean-row">
        <div>
          <div class="clean-row-main">${escHtml(it.title)}</div>
          <div class="clean-row-sub">${escHtml(it.sub)}</div>
        </div>
        ${it.badge}
      </div>
    `).join("");

  // Operating Day Bar (Auto 10 AM open)
  const shiftDate = document.getElementById("shiftDatePicker").value || todayISO();
  const dayLog = SMStore.db.dayLogs.find((d) => d.date === shiftDate);
  const chip = document.getElementById("shiftStatusText");
  const times = document.getElementById("shiftTimesText");

  if (!dayLog && shiftDate === todayISO()) {
    chip.className = "status-chip chip-green";
    chip.textContent = "Open (10:00 AM)";
    times.textContent = `In charge: ${getActiveStaffInCharge()}`;
  } else if (!dayLog) {
    chip.className = "status-chip chip-slate";
    chip.textContent = "No Log";
    times.textContent = "";
  } else {
    const meta = parseDayMeta(dayLog);
    if (dayLog.status === "OPEN") {
      chip.className = "status-chip chip-green";
      chip.textContent = "Open";
      times.textContent = `10:00 AM • In charge: ${meta.activeStaff || dayLog.staffName}`;
    } else {
      chip.className = "status-chip chip-slate";
      chip.textContent = "Closed";
      times.textContent = `${dayLog.startTime || "10:00"} → ${dayLog.endTime} • Drawer: ${Number(dayLog.countedCash).toLocaleString()} EGP`;
    }
  }
}

function openEditDayModal() {
  const date = document.getElementById("shiftDatePicker").value || todayISO();
  const existing = SMStore.db.dayLogs.find((d) => d.date === date) || {
    date, startTime: "10:00", endTime: "", expectedCash: 0, countedCash: 0, discrepancy: 0, status: "OPEN", staffName: getActiveStaffInCharge(), notes: ""
  };
  const meta = parseDayMeta(existing);

  openModal(`Edit Day Log — ${date}`, `
    <div class="form-grid">
      <div>
        <label class="field-label">Open Time</label>
        <input type="time" id="edStart" class="field-input" value="${escHtml(existing.startTime || "10:00")}" />
      </div>
      <div>
        <label class="field-label">Close Time</label>
        <input type="time" id="edEnd" class="field-input" value="${escHtml(existing.endTime || "")}" />
      </div>
      <div class="form-full">
        <label class="field-label">Notes</label>
        <textarea id="edNotes" class="field-input" rows="2">${escHtml(meta.textNotes || "")}</textarea>
      </div>
      <div class="form-full">
        <button class="btn btn-primary" id="saveEditDayBtn">Save</button>
      </div>
    </div>
  `);

  document.getElementById("saveEditDayBtn").onclick = () => {
    meta.textNotes = document.getElementById("edNotes").value.trim();
    SMStore.upsert("DAY_LOGS", "dayLogs", "date", {
      ...existing,
      date,
      startTime: document.getElementById("edStart").value,
      endTime: document.getElementById("edEnd").value,
      notes: JSON.stringify(meta)
    });
    closeModal();
    renderOverview();
    showToast(`Day log ${date} updated.`);
  };
}

function openEndDayModal() {
  const date = document.getElementById("shiftDatePicker").value || todayISO();
  const activeCount = SMStore.db.sessions.filter((s) => s.status === "ACTIVE").length;
  const expectedCash = getExpectedCashBalanceUpTo(date);
  const existing = SMStore.db.dayLogs.find((d) => d.date === date) || { date, startTime: "10:00", staffName: getActiveStaffInCharge(), notes: "" };

  openModal(`End Day & Count Drawer (${date})`, `
    ${activeCount > 0 ? `<div class="auth-error" style="margin-bottom:10px;">${activeCount} active tab(s) still open.</div>` : ""}
    <div class="form-grid">
      <div>
        <label class="field-label">Expected Cash</label>
        <div class="kpi-num">${expectedCash.toLocaleString()} EGP</div>
      </div>
      <div>
        <label class="field-label">End Time</label>
        <input type="time" id="endDayTime" class="field-input" value="${nowTimeHM()}" />
      </div>
      <div class="form-full">
        <label class="field-label">Actual Cash Counted (EGP) *</label>
        <input type="number" id="countedCashInput" class="field-input" placeholder="Enter exact cash counted..." />
      </div>
      <div id="discrepancyBox" class="form-full hidden"></div>
      <div class="form-full" style="display:flex; justify-content:flex-end;">
        <button class="btn btn-primary" id="confirmEndDayBtn">Verify &amp; End Day</button>
      </div>
    </div>
  `);

  document.getElementById("confirmEndDayBtn").onclick = () => {
    const raw = document.getElementById("countedCashInput").value;
    if (raw === "") return showToast("Enter counted cash amount.");
    const counted = Number(raw);
    const diff = counted - expectedCash;

    if (Math.abs(diff) > 0.01) {
      const box = document.getElementById("discrepancyBox");
      box.classList.remove("hidden");
      box.innerHTML = `
        <div style="padding:10px; background:var(--red-soft); border:1px solid var(--red); border-radius:8px; color:var(--red);">
          <strong>Cannot End Day — Discrepancy (${diff > 0 ? "+" : ""}${diff.toFixed(2)} EGP)</strong><br/>
          <span style="font-size:12.5px;">Record missing ${diff < 0 ? "Money Out" : "Money In"} in Accounting first.</span>
          <div style="margin-top:8px;">
            <button class="btn btn-danger-soft btn-sm" id="goToAccountingFixBtn">Go to Accounting</button>
          </div>
        </div>
      `;
      document.getElementById("goToAccountingFixBtn").onclick = () => {
        closeModal();
        switchTab("accounting");
      };
      return;
    }

    const meta = parseDayMeta(existing);
    meta.handovers.push({ type: "CLOSE", staff: getActiveStaffInCharge(), at: new Date().toISOString(), countedCash: counted });

    SMStore.upsert("DAY_LOGS", "dayLogs", "date", {
      ...existing,
      date,
      endTime: document.getElementById("endDayTime").value,
      expectedCash,
      countedCash: counted,
      discrepancy: 0,
      status: "CLOSED",
      staffName: getActiveStaffInCharge(),
      notes: JSON.stringify(meta)
    });
    closeModal();
    renderOverview();
    showToast(`Day ${date} closed.`);
  };
}

/* ---------------- Tab 2: Live & Activity + Mid-Session Updates ---------------- */
function renderLive() {
  const active = SMStore.db.sessions.filter((s) => s.status === "ACTIVE");
  document.getElementById("activeCountBadge").textContent = `${active.length} Active`;
  if (window.SMMap3D.initialized) window.SMMap3D.updateStates(active);

  const listEl = document.getElementById("activeSessionsList");
  if (active.length === 0) {
    listEl.innerHTML = `<div class="empty-state">No active tabs. Click any chair or room on the 3D map.</div>`;
    return;
  }

  listEl.innerHTML = active.map((s) => {
    const liveCalc = calculateSessionPrice(s, new Date());
    const drinksTotal = Number(s.drinksTotal || 0);
    const mins = Math.max(0, Math.round((Date.now() - new Date(s.checkIn).getTime()) / 60000));
    const isHi = state.highlightedSessionId === s.sessionId;
    return `
      <div class="active-card ${isHi ? "highlighted" : ""}" onclick="openActiveTabModal('${escHtml(s.sessionId)}')">
        <div style="display:flex; justify-content:space-between; align-items:center;">
          <strong>${escHtml(s.clientName)}</strong>
          <span class="status-chip chip-green">${escHtml(s.space)}${s.seatNumber ? " #" + escHtml(s.seatNumber) : ""}</span>
        </div>
        <div class="muted-text" style="margin-top:4px;">
          ${escHtml(s.clientPhone)} • In ${formatTimeHM(s.checkIn)} (${Math.floor(mins / 60)}h ${mins % 60}m) •
          <b>${liveCalc.spaceTotal + drinksTotal} EGP</b>${drinksTotal > 0 ? ` (incl. ${drinksTotal} drinks)` : ""}
        </div>
      </div>
    `;
  }).join("");
}

function handleLiveSearch(query) {
  const box = document.getElementById("liveSearchResults");
  const q = query.trim();
  if (!q) {
    box.classList.add("hidden");
    state.highlightedSessionId = null;
    renderLive();
    return;
  }

  const activeMatches = SMStore.db.sessions.filter(
    (s) => s.status === "ACTIVE" && (fuzzyMatch(q, s.clientName) || normalizePhone(s.clientPhone).includes(toWesternDigits(q)) || String(s.clientPhone).includes(q))
  );
  const clientMatches = SMStore.db.clients.filter(
    (c) => fuzzyMatch(q, c.name) || normalizePhone(c.phone).includes(toWesternDigits(q))
  ).slice(0, 5);

  if (activeMatches.length === 1) {
    state.highlightedSessionId = activeMatches[0].sessionId;
    renderLive();
  }

  let html = "";
  activeMatches.forEach((s) => {
    html += `<div class="search-item" onclick="openActiveTabModal('${escHtml(s.sessionId)}')">
      <div><strong>${escHtml(s.clientName)}</strong> <span class="muted-text">(${escHtml(s.clientPhone)})</span></div>
      <span class="status-chip chip-green">Open Tab →</span>
    </div>`;
  });
  clientMatches.forEach((c) => {
    if (activeMatches.some((a) => a.clientId === c.clientId)) return;
    html += `<div class="search-item" onclick="openCheckInModal('COMMON', null, '${escHtml(c.clientId)}')">
      <div><strong>${escHtml(c.name)}</strong> <span class="muted-text">(${escHtml(c.phone)})</span></div>
      <span class="status-chip chip-slate">Check In</span>
    </div>`;
  });

  box.innerHTML = html || `<div class="search-item"><span class="muted-text">No match — click + Check-In</span></div>`;
  box.classList.remove("hidden");
}

function openCheckInModal(defaultSpace = "COMMON", defaultSeat = null, prefillClientId = null) {
  document.getElementById("liveSearchResults").classList.add("hidden");
  const activeAuditorium = SMStore.db.sessions.find((s) => s.status === "ACTIVE" && s.space === "AUDITORIUM");
  if (defaultSpace === "COMMON" && activeAuditorium) {
    showToast("Common Area is currently in Auditorium Mode.");
  }

  // Always default Common Area seat to clicked seat or random free chair 1-24
  const resolvedSeat = defaultSpace === "COMMON" ? (defaultSeat || pickRandomFreeSeat()) : "";
  const preClient = prefillClientId ? SMStore.db.clients.find((c) => c.clientId === prefillClientId) : null;

  openModal(window.currentLang === "ar" ? "تسجيل دخول عميل" : "Client Check-In", `
    <div id="referralArrivalAlert" class="hidden" style="padding:10px; background:var(--green-soft); border:1px solid var(--green); border-radius:8px; color:var(--green); margin-bottom:12px; font-size:13px;">
      <strong>REFERRAL GIFT ELIGIBLE:</strong> Tell this client right now they have a <strong>Free 1 Hour OR Free Drink</strong> on this visit!
    </div>
    <div class="form-grid">
      <div>
        <label class="field-label">Phone Number (Client ID) *</label>
        <input type="tel" id="ciPhone" class="field-input" value="${escHtml(preClient?.phone || "")}" placeholder="010..." />
      </div>
      <div>
        <label class="field-label">Client Name *</label>
        <input type="text" id="ciName" class="field-input" value="${escHtml(preClient?.name || "")}" placeholder="Full name..." />
      </div>
      <div>
        <label class="field-label">Space *</label>
        <select id="ciSpace" class="field-input">
          <option value="COMMON" ${defaultSpace === "COMMON" ? "selected" : ""} ${activeAuditorium ? "disabled" : ""}>Common Area (35/hr, 120 Day)</option>
          <option value="MEETING_ROOM" ${defaultSpace === "MEETING_ROOM" ? "selected" : ""}>Meeting Room (100 / 200 hr)</option>
          <option value="CLASSROOM" ${defaultSpace === "CLASSROOM" ? "selected" : ""}>Classroom (100 / 200 hr)</option>
          <option value="AUDITORIUM" ${defaultSpace === "AUDITORIUM" ? "selected" : ""}>Auditorium (300/hr)</option>
        </select>
      </div>
      <div id="ciSeatWrap">
        <label class="field-label">Seat # (1–24)</label>
        <input type="number" id="ciSeat" class="field-input" min="1" max="24" value="${resolvedSeat || 1}" />
      </div>
      <div id="ciGroupWrap" class="hidden">
        <label class="field-label">Group Size (People)</label>
        <input type="number" id="ciGroup" class="field-input" min="1" value="2" />
      </div>
      <div class="form-full" style="display:flex; align-items:center; gap:8px;">
        <input type="checkbox" id="ciStudent" ${preClient?.isStudent ? "checked" : ""} />
        <label for="ciStudent" style="font-weight:700; font-size:13px;">Student Rate (30 EGP/hr, 100 EGP Full Day)</label>
      </div>
      <div class="form-full">
        <button class="btn btn-primary btn-full" id="submitCheckInBtn">Open Tab &amp; Start Timer</button>
      </div>
    </div>
  `);

  const phoneInp = document.getElementById("ciPhone");
  const nameInp = document.getElementById("ciName");
  const stuChk = document.getElementById("ciStudent");
  const alertBox = document.getElementById("referralArrivalAlert");

  function checkExisting() {
    const norm = normalizePhone(phoneInp.value);
    const found = SMStore.db.clients.find((c) => c.clientId === norm || normalizePhone(c.phone) === norm);
    if (found) {
      if (!nameInp.value) nameInp.value = found.name;
      if (found.isStudent) stuChk.checked = true;
      alertBox.classList.toggle("hidden", found.referralRewardStatus !== "PENDING_NEXT_VISIT");
    } else {
      alertBox.classList.add("hidden");
    }
  }
  phoneInp.addEventListener("input", checkExisting);
  if (preClient) checkExisting();

  const spaceSel = document.getElementById("ciSpace");
  const toggleSpaceExtras = () => {
    const v = spaceSel.value;
    document.getElementById("ciSeatWrap").classList.toggle("hidden", v !== "COMMON");
    document.getElementById("ciGroupWrap").classList.toggle("hidden", v !== "MEETING_ROOM" && v !== "CLASSROOM");
  };
  spaceSel.addEventListener("change", toggleSpaceExtras);
  toggleSpaceExtras();

  document.getElementById("submitCheckInBtn").onclick = () => {
    const phone = normalizePhone(phoneInp.value);
    const name = nameInp.value.trim();
    const staff = getActiveStaffInCharge();
    if (!phone || !name) return showToast("Name and Phone number are required.");

    let client = SMStore.db.clients.find((c) => c.clientId === phone);
    if (!client) {
      client = {
        clientId: phone, name, phone, isStudent: stuChk.checked,
        source: "", sourceDetails: "", referrerPhone: "", referrerName: "",
        referralRewardStatus: "NONE", referralRewardType: "",
        visitsCount: 0, accountManager: staff, createdAt: new Date().toISOString(), notes: ""
      };
      SMStore.upsert("CLIENTS", "clients", "clientId", client);
    } else if (stuChk.checked && !client.isStudent) {
      client.isStudent = true;
      SMStore.upsert("CLIENTS", "clients", "clientId", client);
    }

    const space = spaceSel.value;
    const chosenSeat = space === "COMMON" ? (Number(document.getElementById("ciSeat").value) || pickRandomFreeSeat()) : "";

    SMStore.upsert("SESSIONS", "sessions", "sessionId", {
      sessionId: genId("SES"), date: todayISO(), clientId: client.clientId,
      clientName: name, clientPhone: phone, space, seatNumber: chosenSeat,
      groupSize: Number(document.getElementById("ciGroup").value || 1),
      isStudent: stuChk.checked || Boolean(client.isStudent),
      checkIn: new Date().toISOString(), checkOut: "", closingSplitApplied: false,
      billableHours: 0, spaceTotal: 0, drinksJson: "[]", drinksTotal: 0,
      referralRewardApplied: "", discountAmount: 0, discountReason: "",
      finalTotal: 0, paymentMethod: "UNPAID", staffName: staff, status: "ACTIVE"
    });
    closeModal();
    renderAll();
    showToast(`${name} checked into ${space}${chosenSeat ? " #" + chosenSeat : ""}.`);
  };
}

/**
 * Active Tab Modal: Mid-Session Kitchen Drinks & Seat Updates + Checkout Button
 */
window.openActiveTabModal = (sessionId) => {
  document.getElementById("liveSearchResults").classList.add("hidden");
  const session = SMStore.db.sessions.find((s) => s.sessionId === sessionId);
  if (!session) return;

  const existingDrinks = safeParseDrinks(session.drinksJson);
  const drinkCounts = {};
  DRINK_MENU.forEach((d) => {
    const found = existingDrinks.find((x) => x.id === d.id);
    drinkCounts[d.id] = found ? Number(found.qty || 0) : 0;
  });

  const calc = calculateSessionPrice(session, new Date());

  openModal(`Active Tab — ${session.clientName}`, `
    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px; padding:10px 12px; background:var(--ivory); border-radius:8px;">
      <div>
        <div><strong>${escHtml(session.space)}${session.seatNumber ? " #" + escHtml(session.seatNumber) : ""}</strong> • Since ${formatTimeHM(session.checkIn)}</div>
        <div class="muted-text">Space accrued: <b>${calc.spaceTotal} EGP</b> (${calc.totalHours}h)</div>
      </div>
      <span class="status-chip chip-green">LIVE</span>
    </div>

    <label class="field-label">Update Drinks / Kitchen Items Mid-Session</label>
    <div class="drinks-grid" style="margin-bottom:14px;">
      ${DRINK_MENU.map((d) => `
        <div class="drink-row">
          <div><strong>${d.nameAr}</strong> <span class="muted-text">(${d.price})</span></div>
          <div class="stepper">
            <button type="button" class="step-btn" onclick="adjMidDrink('${d.id}', -1)">-</button>
            <span id="mdq-${d.id}">${drinkCounts[d.id]}</span>
            <button type="button" class="step-btn" onclick="adjMidDrink('${d.id}', 1)">+</button>
          </div>
        </div>
      `).join("")}
    </div>

    <div class="form-grid" style="margin-bottom:14px;">
      <div>
        <label class="field-label">Seat # (if Common)</label>
        <input type="number" id="midSeat" class="field-input" min="1" max="24" value="${escHtml(session.seatNumber || 1)}" ${session.space !== "COMMON" ? "disabled" : ""} />
      </div>
      <div style="display:flex; align-items:flex-end;">
        <label style="display:flex; gap:8px; align-items:center; font-weight:700; font-size:13px;">
          <input type="checkbox" id="midStudent" ${session.isStudent ? "checked" : ""} /> Student Rate
        </label>
      </div>
    </div>

    <div style="display:flex; gap:10px; flex-wrap:wrap;">
      <button class="btn btn-outline" style="flex:1;" id="saveMidTabBtn">Save &amp; Update Tab</button>
      <button class="btn btn-success-soft" style="flex:1;" id="goCheckoutBtn">Checkout &amp; Pay →</button>
    </div>
  `);

  window.adjMidDrink = (id, delta) => {
    drinkCounts[id] = Math.max(0, (drinkCounts[id] || 0) + delta);
    document.getElementById(`mdq-${id}`).textContent = drinkCounts[id];
  };

  function persistMidUpdates() {
    const drinksList = [];
    let drinksTotal = 0;
    DRINK_MENU.forEach((d) => {
      if (drinkCounts[d.id] > 0) {
        drinksList.push({ id: d.id, name: d.nameAr, qty: drinkCounts[d.id], price: d.price });
        drinksTotal += drinkCounts[d.id] * d.price;
      }
    });
    const updated = {
      ...session,
      seatNumber: session.space === "COMMON" ? Number(document.getElementById("midSeat").value || session.seatNumber) : session.seatNumber,
      isStudent: document.getElementById("midStudent").checked,
      drinksJson: JSON.stringify(drinksList),
      drinksTotal
    };
    SMStore.upsert("SESSIONS", "sessions", "sessionId", updated);
  }

  document.getElementById("saveMidTabBtn").onclick = () => {
    persistMidUpdates();
    closeModal();
    renderAll();
    showToast("Tab updated.");
  };

  document.getElementById("goCheckoutBtn").onclick = () => {
    persistMidUpdates();
    openEndSessionModal(sessionId);
  };
};

function openCustomSessionModal() {
  openModal("Custom / Missed Visit", `
    <div class="form-grid">
      <div>
        <label class="field-label">Phone Number *</label>
        <input type="tel" id="csPhone" class="field-input" placeholder="010..." />
      </div>
      <div>
        <label class="field-label">Client Name *</label>
        <input type="text" id="csName" class="field-input" placeholder="Full name..." />
      </div>
      <div>
        <label class="field-label">Mode *</label>
        <select id="csMode" class="field-input">
          <option value="CLOSED">Already Left (Completed)</option>
          <option value="ACTIVE">Still Here (Backdate Check-In)</option>
        </select>
      </div>
      <div>
        <label class="field-label">Space *</label>
        <select id="csSpace" class="field-input">
          <option value="COMMON">Common Area (35/hr, 120 Day)</option>
          <option value="MEETING_ROOM">Meeting Room (100/200 hr)</option>
          <option value="CLASSROOM">Classroom (100/200 hr)</option>
          <option value="AUDITORIUM">Auditorium (300/hr)</option>
        </select>
      </div>
      <div>
        <label class="field-label">Date *</label>
        <input type="date" id="csDate" class="field-input" value="${todayISO()}" />
      </div>
      <div>
        <label class="field-label">Check-In *</label>
        <input type="time" id="csIn" class="field-input" value="14:00" />
      </div>
      <div id="csOutWrap">
        <label class="field-label">Check-Out *</label>
        <input type="time" id="csOut" class="field-input" value="16:00" />
      </div>
      <div>
        <label class="field-label">Seat # / Group Size</label>
        <input type="number" id="csMetaNum" class="field-input" min="1" value="1" />
      </div>
      <div class="form-full" style="display:flex; gap:8px; align-items:center;">
        <input type="checkbox" id="csStudent" />
        <label for="csStudent" style="font-weight:700; font-size:13px;">Student Rate</label>
      </div>

      <div id="csClosedExtras" class="form-full" style="border-top:1px solid var(--pale-sand); padding-top:10px;">
        <label class="field-label">Drinks</label>
        <div class="drinks-grid" style="margin-bottom:10px;">
          ${DRINK_MENU.map((d) => `
            <div class="drink-row">
              <div><strong>${d.nameAr}</strong> <span class="muted-text">(${d.price})</span></div>
              <div class="stepper">
                <button type="button" class="step-btn" onclick="adjCsDrink('${d.id}', -1)">-</button>
                <span id="csq-${d.id}">0</span>
                <button type="button" class="step-btn" onclick="adjCsDrink('${d.id}', 1)">+</button>
              </div>
            </div>
          `).join("")}
        </div>
        <div id="csFirstVisitSource" class="hidden" style="margin-bottom:10px;">
          <label class="field-label">How did they find us? (First Visit Only) *</label>
          <select id="csSource" class="field-input">
            <option value="">Select source...</option>
            <option value="Social Media">Social Media</option>
            <option value="Referral">Referral</option>
            <option value="Google Maps">Google Maps</option>
            <option value="Walk-in">Walk-in</option>
            <option value="Other">Other</option>
          </select>
        </div>
        <div class="form-grid">
          <div>
            <label class="field-label">Total (EGP)</label>
            <input type="number" id="csTotal" class="field-input" value="70" />
            <div id="csCalcHint" class="muted-text"></div>
          </div>
          <div>
            <label class="field-label">Method *</label>
            <select id="csMethod" class="field-input">
              <option value="CASH">Cash</option>
              <option value="INSTAPAY">InstaPay</option>
              <option value="VODAFONE_CASH">Vodafone Cash</option>
            </select>
          </div>
          <div id="csDiscReasonWrap" class="form-full hidden">
            <label class="field-label">Discount Reason *</label>
            <input type="text" id="csDiscReason" class="field-input" />
          </div>
        </div>
      </div>

      <div class="form-full">
        <button class="btn btn-primary btn-full" id="saveCustomSessionBtn">Save Visit</button>
      </div>
    </div>
  `);

  const csDrinks = {};
  DRINK_MENU.forEach((d) => { csDrinks[d.id] = 0; });
  let csComputedTotal = 70;

  function checkFirstVisit() {
    const ph = normalizePhone(document.getElementById("csPhone").value);
    const existing = SMStore.db.clients.find((c) => c.clientId === ph);
    if (existing) {
      if (!document.getElementById("csName").value) document.getElementById("csName").value = existing.name;
      if (existing.isStudent) document.getElementById("csStudent").checked = true;
    }
    const isFirst = !existing || (Number(existing.visitsCount || 0) === 0 && !String(existing.source || "").trim());
    document.getElementById("csFirstVisitSource").classList.toggle("hidden", !isFirst || document.getElementById("csMode").value !== "CLOSED");
    recalcCustom();
  }

  function recalcCustom() {
    const date = document.getElementById("csDate").value || todayISO();
    const inT = document.getElementById("csIn").value || "14:00";
    const outT = document.getElementById("csOut").value || "16:00";
    const space = document.getElementById("csSpace").value;
    const isStudent = document.getElementById("csStudent").checked;
    const metaNum = Number(document.getElementById("csMetaNum").value || 1);

    const startDt = new Date(`${date}T${inT}:00`);
    let endDt = new Date(`${date}T${outT}:00`);
    if (endDt <= startDt) endDt = new Date(endDt.getTime() + 24 * 3600000);

    const calc = calculateSessionPrice({ space, isStudent, groupSize: metaNum, checkIn: startDt.toISOString() }, endDt);
    let dSum = 0;
    DRINK_MENU.forEach((d) => { dSum += (csDrinks[d.id] || 0) * d.price; });
    csComputedTotal = calc.spaceTotal + dSum;
    document.getElementById("csTotal").value = csComputedTotal;
    document.getElementById("csCalcHint").textContent = `${calc.totalHours}h (${calc.spaceTotal} EGP) + ${dSum} EGP drinks`;
    document.getElementById("csDiscReasonWrap").classList.add("hidden");
  }

  window.adjCsDrink = (id, delta) => {
    csDrinks[id] = Math.max(0, (csDrinks[id] || 0) + delta);
    document.getElementById(`csq-${id}`).textContent = csDrinks[id];
    recalcCustom();
  };

  document.getElementById("csPhone").addEventListener("input", checkFirstVisit);
  ["csMode", "csSpace", "csDate", "csIn", "csOut", "csMetaNum", "csStudent"].forEach((id) => {
    document.getElementById(id).addEventListener("change", () => {
      const closed = document.getElementById("csMode").value === "CLOSED";
      document.getElementById("csOutWrap").classList.toggle("hidden", !closed);
      document.getElementById("csClosedExtras").classList.toggle("hidden", !closed);
      checkFirstVisit();
    });
  });
  document.getElementById("csTotal").addEventListener("input", () => {
    document.getElementById("csDiscReasonWrap").classList.toggle("hidden", Number(document.getElementById("csTotal").value) >= csComputedTotal);
  });

  checkFirstVisit();

  document.getElementById("saveCustomSessionBtn").onclick = () => {
    const phone = normalizePhone(document.getElementById("csPhone").value);
    const name = document.getElementById("csName").value.trim();
    const staff = getActiveStaffInCharge();
    if (!phone || !name) return showToast("Phone and Name are required.");

    const mode = document.getElementById("csMode").value;
    const space = document.getElementById("csSpace").value;
    const date = document.getElementById("csDate").value || todayISO();
    const inT = document.getElementById("csIn").value;
    const outT = document.getElementById("csOut").value;
    const isStudent = document.getElementById("csStudent").checked;
    const metaNum = Number(document.getElementById("csMetaNum").value || 1);

    const startDt = new Date(`${date}T${inT}:00`);
    let endDt = new Date(`${date}T${outT}:00`);
    if (endDt <= startDt) endDt = new Date(endDt.getTime() + 24 * 3600000);

    let client = SMStore.db.clients.find((c) => c.clientId === phone);
    const isFirst = !client || (Number(client.visitsCount || 0) === 0 && !String(client.source || "").trim());

    if (mode === "ACTIVE") {
      if (!client) {
        SMStore.upsert("CLIENTS", "clients", "clientId", {
          clientId: phone, name, phone, isStudent, source: "", sourceDetails: "",
          referrerPhone: "", referrerName: "", referralRewardStatus: "NONE", referralRewardType: "",
          visitsCount: 0, accountManager: staff, createdAt: new Date().toISOString(), notes: ""
        });
      }
      SMStore.upsert("SESSIONS", "sessions", "sessionId", {
        sessionId: genId("SES"), date, clientId: phone, clientName: name, clientPhone: phone,
        space, seatNumber: space === "COMMON" ? (metaNum || pickRandomFreeSeat()) : "", groupSize: metaNum,
        isStudent: isStudent || Boolean(client?.isStudent), checkIn: startDt.toISOString(), checkOut: "",
        closingSplitApplied: false, billableHours: 0, spaceTotal: 0, drinksJson: "[]", drinksTotal: 0,
        referralRewardApplied: "", discountAmount: 0, discountReason: "", finalTotal: 0,
        paymentMethod: "UNPAID", staffName: staff, status: "ACTIVE"
      });
      closeModal();
      renderAll();
      return showToast(`Backdated check-in opened for ${name}.`);
    }

    let src = client?.source || "";
    if (isFirst) {
      src = document.getElementById("csSource").value;
      if (!src) return showToast("Select source for this first-time client.");
    }

    const finalTotal = Number(document.getElementById("csTotal").value || 0);
    const discAmt = Math.max(0, csComputedTotal - finalTotal);
    const discReason = document.getElementById("csDiscReason").value.trim();
    if (discAmt > 0 && !discReason) return showToast("Discount reason required.");

    const calc = calculateSessionPrice({ space, isStudent, groupSize: metaNum, checkIn: startDt.toISOString() }, endDt);
    const drinksList = [];
    let dSum = 0;
    DRINK_MENU.forEach((d) => {
      if (csDrinks[d.id] > 0) {
        drinksList.push({ id: d.id, name: d.nameAr, qty: csDrinks[d.id], price: d.price });
        dSum += csDrinks[d.id] * d.price;
      }
    });

    const updatedClient = {
      ...(client || {}),
      clientId: phone, name, phone,
      isStudent: isStudent || Boolean(client?.isStudent) || discReason === "Student discount",
      source: src,
      visitsCount: Number(client?.visitsCount || 0) + 1,
      accountManager: client?.accountManager || staff,
      createdAt: client?.createdAt || new Date().toISOString()
    };
    SMStore.upsert("CLIENTS", "clients", "clientId", updatedClient);

    const sesId = genId("SES");
    const method = document.getElementById("csMethod").value;
    SMStore.upsert("SESSIONS", "sessions", "sessionId", {
      sessionId: sesId, date, clientId: phone, clientName: name, clientPhone: phone,
      space, seatNumber: space === "COMMON" ? metaNum : "", groupSize: metaNum,
      isStudent: updatedClient.isStudent, checkIn: startDt.toISOString(), checkOut: endDt.toISOString(),
      closingSplitApplied: calc.closingSplitApplied, billableHours: calc.totalHours, spaceTotal: calc.spaceTotal,
      drinksJson: JSON.stringify(drinksList), drinksTotal: dSum, referralRewardApplied: "",
      discountAmount: discAmt, discountReason: discReason, finalTotal, paymentMethod: method,
      staffName: staff, status: "CLOSED"
    });

    SMStore.upsert("ACCOUNTING", "accounting", "txId", {
      txId: genId("TX"), timestamp: new Date().toISOString(), date, type: "IN",
      category: `Session (${space})`, amount: finalTotal, method,
      details: `${name} (${inT}–${outT}) • Space ${calc.spaceTotal} + Drinks ${dSum}`,
      linkedClientId: phone, linkedRefId: sesId, staffName: staff
    });

    closeModal();
    renderAll();
    showToast(`Visit saved: ${finalTotal} EGP.`);
  };
}

function openEndSessionModal(sessionId) {
  document.getElementById("liveSearchResults").classList.add("hidden");
  const session = SMStore.db.sessions.find((s) => s.sessionId === sessionId);
  if (!session) return;
  const client = SMStore.db.clients.find((c) => c.clientId === session.clientId) || {};

  // Strictly ask ONLY on client's 1st visit ever
  const isFirstVisit = Number(client.visitsCount || 0) === 0 && !String(client.source || "").trim();
  const hasReferralReward = client.referralRewardStatus === "PENDING_NEXT_VISIT";

  const existingDrinks = safeParseDrinks(session.drinksJson);
  const drinkCounts = {};
  DRINK_MENU.forEach((d) => {
    const found = existingDrinks.find((x) => x.id === d.id);
    drinkCounts[d.id] = found ? Number(found.qty || 0) : 0;
  });

  const calc = calculateSessionPrice(session, new Date());

  openModal(`Checkout — ${session.clientName}`, `
    <div>
      <label class="field-label">1. Kitchen / Drinks on Tab</label>
      <div class="drinks-grid" style="margin-bottom:12px;">
        ${DRINK_MENU.map((d) => `
          <div class="drink-row">
            <div><strong>${d.nameAr}</strong> <span class="muted-text">(${d.price} EGP)</span></div>
            <div class="stepper">
              <button type="button" class="step-btn" onclick="adjDrink('${d.id}', -1)">-</button>
              <span id="dq-${d.id}">${drinkCounts[d.id]}</span>
              <button type="button" class="step-btn" onclick="adjDrink('${d.id}', 1)">+</button>
            </div>
          </div>
        `).join("")}
      </div>

      ${isFirstVisit ? `
        <div class="form-grid" style="margin-bottom:12px; padding-top:8px; border-top:1px solid var(--pale-sand);">
          <div class="form-full">
            <label class="field-label">2. How did they find us? (First Visit Only) *</label>
            <select id="esSource" class="field-input">
              <option value="">Select source...</option>
              <option value="Social Media">Social Media</option>
              <option value="Referral">Referral (From a friend)</option>
              <option value="Google Maps">Google Maps</option>
              <option value="Walk-in">Walk-in</option>
              <option value="Other">Other</option>
            </select>
          </div>
          <div id="esOtherWrap" class="form-full hidden">
            <label class="field-label">Specify Other *</label>
            <input type="text" id="esOtherText" class="field-input" />
          </div>
          <div id="esRefWrap" class="form-full hidden">
            <label class="field-label">Referrer Name / Phone (Optional)</label>
            <input type="text" id="esReferrer" class="field-input" />
          </div>
        </div>
      ` : ""}

      <div style="padding:10px 12px; background:var(--ivory); border:1px solid var(--greige); border-radius:8px; margin-bottom:12px;">
        <div><strong>Time:</strong> ${calc.totalHours}h → <b>${calc.spaceTotal} EGP</b>
          ${calc.closingSplitApplied ? `<span class="status-chip chip-amber">10 PM Split</span>` : ""}
        </div>
        <div id="esDrinksLine"><strong>Drinks:</strong> 0 EGP</div>
        ${hasReferralReward ? `
          <div style="margin-top:8px;">
            <label class="field-label" style="color:var(--green);">Apply Referral Gift:</label>
            <select id="esReferralChoice" class="field-input">
              <option value="NONE">Save for later</option>
              <option value="FREE_HOUR">Free 1 Hour (-${session.isStudent ? 30 : 35} EGP)</option>
              <option value="FREE_DRINK">Free Drink</option>
            </select>
          </div>
        ` : ""}
      </div>

      <div class="form-grid" style="margin-bottom:12px;">
        <div>
          <label class="field-label">Final Total (EGP) — Edit for Discount</label>
          <input type="number" id="esFinalTotal" class="field-input" value="${calc.spaceTotal}" />
        </div>
        <div>
          <label class="field-label">Payment Method *</label>
          <select id="esMethod" class="field-input">
            <option value="CASH">Cash</option>
            <option value="INSTAPAY">InstaPay</option>
            <option value="VODAFONE_CASH">Vodafone Cash</option>
          </select>
        </div>
        <div id="esDiscountReasonWrap" class="form-full hidden">
          <label class="field-label">Discount Reason *</label>
          <select id="esDiscPreset" class="field-input" style="margin-bottom:6px;">
            <option value="">Select reason...</option>
            <option value="Student discount">Student discount (Saves student profile)</option>
            <option value="Promo / Loyalty">Promo / Loyalty</option>
            <option value="Other">Other</option>
          </select>
          <input type="text" id="esDiscCustom" class="field-input" placeholder="Explain if Other..." />
        </div>
      </div>

      <button class="btn btn-success-soft btn-full" id="finalizeTabBtn">Confirm Payment &amp; Close Tab</button>
    </div>
  `);

  let baseComputedTotal = calc.spaceTotal;
  const finalInp = document.getElementById("esFinalTotal");
  const discWrap = document.getElementById("esDiscountReasonWrap");

  function recomputeTotals() {
    let drinksSum = 0;
    let maxDrink = 0;
    DRINK_MENU.forEach((d) => {
      const q = drinkCounts[d.id];
      if (q > 0) {
        drinksSum += q * d.price;
        if (d.price > maxDrink) maxDrink = d.price;
      }
    });
    document.getElementById("esDrinksLine").innerHTML = `<strong>Drinks:</strong> ${drinksSum} EGP`;

    let giftDeduct = 0;
    const refSel = document.getElementById("esReferralChoice");
    if (refSel) {
      if (refSel.value === "FREE_HOUR") giftDeduct = session.isStudent ? 30 : 35;
      if (refSel.value === "FREE_DRINK") giftDeduct = maxDrink;
    }

    baseComputedTotal = Math.max(0, calc.spaceTotal + drinksSum - giftDeduct);
    finalInp.value = baseComputedTotal;
    discWrap.classList.add("hidden");
  }

  window.adjDrink = (id, delta) => {
    drinkCounts[id] = Math.max(0, (drinkCounts[id] || 0) + delta);
    document.getElementById(`dq-${id}`).textContent = drinkCounts[id];
    recomputeTotals();
  };

  recomputeTotals();

  if (document.getElementById("esReferralChoice")) {
    document.getElementById("esReferralChoice").addEventListener("change", recomputeTotals);
  }
  finalInp.addEventListener("input", () => {
    discWrap.classList.toggle("hidden", Number(finalInp.value) >= baseComputedTotal);
  });

  if (isFirstVisit) {
    const srcSel = document.getElementById("esSource");
    srcSel.addEventListener("change", () => {
      document.getElementById("esOtherWrap").classList.toggle("hidden", srcSel.value !== "Other");
      document.getElementById("esRefWrap").classList.toggle("hidden", srcSel.value !== "Referral");
    });
  }

  document.getElementById("finalizeTabBtn").onclick = () => {
    let source = client.source || "";
    let sourceDetails = client.sourceDetails || "";
    let referrerRaw = "";

    if (isFirstVisit) {
      source = document.getElementById("esSource").value;
      if (!source) return showToast("Select how this first-time client found us.");
      if (source === "Other") {
        sourceDetails = document.getElementById("esOtherText").value.trim();
        if (!sourceDetails) return showToast("Enter details for 'Other'.");
      }
      if (source === "Referral") referrerRaw = document.getElementById("esReferrer").value.trim();
    }

    const finalTotal = Number(finalInp.value || 0);
    const discountAmount = Math.max(0, baseComputedTotal - finalTotal);
    let discountReason = "";
    if (discountAmount > 0) {
      const preset = document.getElementById("esDiscPreset").value;
      const custom = document.getElementById("esDiscCustom").value.trim();
      discountReason = preset === "Other" ? custom : (preset || custom);
      if (!discountReason) return showToast("Discount reason required.");
    }

    const drinksList = [];
    let drinksTotal = 0;
    DRINK_MENU.forEach((d) => {
      if (drinkCounts[d.id] > 0) {
        drinksList.push({ id: d.id, name: d.nameAr, qty: drinkCounts[d.id], price: d.price });
        drinksTotal += drinkCounts[d.id] * d.price;
      }
    });

    const staff = getActiveStaffInCharge();
    const method = document.getElementById("esMethod").value;

    const updatedClient = {
      ...client,
      clientId: session.clientId, name: session.clientName, phone: session.clientPhone,
      source, sourceDetails, visitsCount: Number(client.visitsCount || 0) + 1
    };
    if (discountReason === "Student discount") updatedClient.isStudent = true;

    const refChoice = document.getElementById("esReferralChoice")?.value || "NONE";
    if (hasReferralReward && refChoice !== "NONE") {
      updatedClient.referralRewardStatus = "REDEEMED";
      updatedClient.referralRewardType = refChoice;
    }

    let showReferralClosePrompt = false;
    if (isFirstVisit && source === "Referral") {
      updatedClient.referralRewardStatus = "PENDING_NEXT_VISIT";
      updatedClient.referrerName = referrerRaw;
      const refNorm = normalizePhone(referrerRaw);
      if (refNorm) {
        updatedClient.referrerPhone = refNorm;
        const referrerClient = SMStore.db.clients.find((c) => c.clientId === refNorm);
        if (referrerClient) {
          SMStore.upsert("CLIENTS", "clients", "clientId", { ...referrerClient, referralRewardStatus: "PENDING_NEXT_VISIT" });
        }
      }
      showReferralClosePrompt = true;
    }

    SMStore.upsert("CLIENTS", "clients", "clientId", updatedClient);

    SMStore.upsert("SESSIONS", "sessions", "sessionId", {
      ...session,
      checkOut: new Date().toISOString(),
      closingSplitApplied: calc.closingSplitApplied,
      billableHours: calc.totalHours,
      spaceTotal: calc.spaceTotal,
      drinksJson: JSON.stringify(drinksList),
      drinksTotal,
      referralRewardApplied: refChoice !== "NONE" ? refChoice : "",
      discountAmount,
      discountReason,
      finalTotal,
      paymentMethod: method,
      staffName: staff,
      status: "CLOSED"
    });

    SMStore.upsert("ACCOUNTING", "accounting", "txId", {
      txId: genId("TX"), timestamp: new Date().toISOString(), date: todayISO(), type: "IN",
      category: `Session (${session.space})`, amount: finalTotal, method,
      details: `${session.clientName} • Space ${calc.spaceTotal} + Kitchen ${drinksTotal}`,
      linkedClientId: session.clientId, linkedRefId: session.sessionId, staffName: staff
    });

    closeModal();
    renderAll();

    if (showReferralClosePrompt) {
      openModal("Tell Client About Referral Gift", `
        <p style="font-size:14.5px; line-height:1.6;">
          Tell <strong>${escHtml(session.clientName)}</strong> before leaving: on their <strong>next visit</strong> they get a <strong>Free 1 Hour OR Free Drink</strong> (and their referrer gets one too)!
        </p>
        <button class="btn btn-primary" onclick="closeModal()">Done</button>
      `);
    } else {
      showToast(`Closed: ${finalTotal} EGP (${method}).`);
    }
  };
}

/* ---------------- Tab 3: Sales / CRM + Linked Contracts ---------------- */
function getStageColorClass(stage, lastContactedAt, createdAt) {
  if (stage !== "ONGOING") return "";
  const hrs = (Date.now() - new Date(lastContactedAt || createdAt).getTime()) / 3600000;
  if (hrs > 48) return "stage-red";
  if (hrs > 24) return "stage-yellow";
  return "stage-green";
}

function getAllContractsCombined() {
  const wonIds = new Set(SMStore.db.contracts.map((c) => c.contractId));
  const drafts = (SMStore.db.draftContracts || []).filter((c) => !wonIds.has(c.contractId));
  const finalized = SMStore.db.contracts.map((c) => ({ ...c, status: c.status || "WON" }));
  return [...drafts, ...finalized];
}

function renderCRM() {
  const isContracts = state.crmStage === "CONTRACTS";
  document.getElementById("crmContentArea").classList.toggle("hidden", isContracts);
  document.getElementById("crmContractsArea").classList.toggle("hidden", !isContracts);

  const q = document.getElementById("crmSearchInput").value.trim();

  if (isContracts) {
    const allC = getAllContractsCombined().filter((c) => !q || fuzzyMatch(q, c.tradeName) || fuzzyMatch(q, c.repName));
    const listEl = document.getElementById("crmContractsList");
    const detEl = document.getElementById("crmContractDetail");

    listEl.innerHTML = allC.length === 0
      ? `<div class="empty-state">No contracts yet.</div>`
      : allC.map((c) => {
          const st = c.status || "ONGOING";
          const colorCls = getStageColorClass(st, c.lastContactedAt || c.createdAt, c.createdAt);
          const badgeCls = st === "WON" ? "chip-green" : (st === "LOST" ? "chip-red" : "chip-amber");
          return `
            <div class="crm-lead-item ${colorCls} ${state.selectedContractId === c.contractId ? "active" : ""}" onclick="selectContract('${escHtml(c.contractId)}')">
              <div style="display:flex; justify-content:space-between; align-items:center;">
                <strong>${escHtml(c.tradeName)}</strong>
                <span class="status-chip ${badgeCls}">${escHtml(st)}</span>
              </div>
              <div class="muted-text">${escHtml(c.repName)} • ${escHtml(c.annualRent)} EGP • ${timeAgoText(c.lastContactedAt || c.createdAt)}</div>
            </div>
          `;
        }).join("");

    const activeC = allC.find((c) => c.contractId === state.selectedContractId);
    if (!activeC) {
      detEl.innerHTML = `<div class="empty-state">Select a contract to manage status, follow up, or download PDF.</div>`;
      return;
    }

    const cStatus = activeC.status || "ONGOING";
    const linkedLead = SMStore.db.crm.find((l) => l.leadId === activeC.linkedLeadId);
    detEl.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:flex-start; flex-wrap:wrap; gap:10px;">
        <div>
          <span class="tiny-label">VIRTUAL OFFICE CONTRACT • OFFICE #${escHtml(activeC.officeNumber)}</span>
          <h2 style="margin:4px 0;">${escHtml(activeC.tradeName)}</h2>
          <div class="muted-text">Rep: <strong>${escHtml(activeC.repName)}</strong> • ${escHtml(activeC.startDate)} → ${escHtml(activeC.endDate)}</div>
        </div>
        <span class="status-chip ${cStatus === "WON" ? "chip-green" : (cStatus === "LOST" ? "chip-red" : "chip-amber")}">${escHtml(cStatus)}</span>
      </div>

      <div style="margin:12px 0; padding:10px 12px; background:var(--ivory); border-radius:8px; font-size:13px;">
        Annual Rent: <b>${escHtml(activeC.annualRent)} EGP</b> • Services: <b>${escHtml(activeC.servicesFee)} EGP</b> • Deposit: <b>${escHtml(activeC.securityDeposit)} EGP</b><br/>
        <span class="muted-text">${cStatus === "WON" ? "Recorded in Google Sheet & Accounting" : "Draft only — NOT recorded in Accounting or Contracts Sheet until marked WON"}</span>
      </div>

      <div style="display:flex; gap:8px; flex-wrap:wrap; margin:12px 0;">
        <button class="btn btn-primary btn-sm" onclick="downloadContractById('${escHtml(activeC.contractId)}')">Download PDF</button>
        ${linkedLead ? `<button class="btn btn-outline btn-sm" onclick="jumpToLead('${escHtml(linkedLead.leadId)}')">Open Linked CRM Lead</button>` : ""}
        ${cStatus === "ONGOING" ? `<button class="btn btn-outline btn-sm" onclick="logContractFollowUp('${escHtml(activeC.contractId)}')">+ Log Contact (${activeC.contactCount || 1})</button>` : ""}
      </div>

      ${cStatus === "ONGOING" ? `
        <div class="hairline"></div>
        <div style="display:flex; gap:10px; flex-wrap:wrap;">
          <button class="btn btn-success-soft" onclick="openMarkContractWonModal('${escHtml(activeC.contractId)}')">Mark Won &amp; Record Payment</button>
          <button class="btn btn-danger-soft" onclick="openMarkContractLostModal('${escHtml(activeC.contractId)}')">Mark Lost</button>
        </div>
      ` : ""}
    `;
    return;
  }

  // Standard Leads View (shows status & last contact right on list item without clicking!)
  const leads = SMStore.db.crm.filter((l) => l.stage === state.crmStage && (!q || fuzzyMatch(q, l.name) || String(l.phone).includes(q)));

  document.getElementById("crmListPane").innerHTML = leads.length === 0
    ? `<div class="empty-state">No leads in ${escHtml(state.crmStage)}</div>`
    : leads.map((l) => {
      const colorCls = getStageColorClass(l.stage, l.lastContactedAt, l.createdAt);
      const lastInfo = l.stage === "ONGOING"
        ? `${l.lastContactMethod || l.source} (${timeAgoText(l.lastContactedAt || l.createdAt)})`
        : (l.stage === "WON" ? "Deal Won" : (l.lostReason || "Lost"));
      return `
        <div class="crm-lead-item ${colorCls} ${state.selectedLeadId === l.leadId ? "active" : ""}" onclick="selectLead('${escHtml(l.leadId)}')">
          <div style="display:flex; justify-content:space-between; align-items:center;">
            <strong>${escHtml(l.name)}</strong>
            <span class="status-chip chip-slate">${escHtml(lastInfo)}</span>
          </div>
          <div class="muted-text">${escHtml(l.phone || l.leadId)} • ${escHtml(l.serviceInquired)} • ${l.contactCount || 0} touch(es)</div>
        </div>
      `;
    }).join("");

  const activeLead = SMStore.db.crm.find((l) => l.leadId === state.selectedLeadId);
  const det = document.getElementById("crmDetailPane");
  if (!activeLead) {
    det.innerHTML = `<div class="empty-state">${t("selectLeadHint")}</div>`;
    return;
  }

  const canChooseNoResponse = Number(activeLead.contactCount || 0) >= 3;
  const linkedContract = getAllContractsCombined().find((c) => c.linkedLeadId === activeLead.leadId);

  det.innerHTML = `
    <div style="display:flex; justify-content:space-between; align-items:flex-start; flex-wrap:wrap; gap:10px;">
      <div>
        <span class="tiny-label">${escHtml(activeLead.source)} • ${escHtml(activeLead.serviceInquired)}</span>
        <h2 style="margin:4px 0;">${escHtml(activeLead.name)}</h2>
        <div class="muted-text">In Charge: <strong>${escHtml(activeLead.accountManager)}</strong> • Touches: <strong>${activeLead.contactCount || 0}</strong> • Last: ${timeAgoText(activeLead.lastContactedAt || activeLead.createdAt)}</div>
      </div>
      <span class="status-chip chip-slate">${escHtml(activeLead.stage)}</span>
    </div>

    <div class="phone-hero-card">${escHtml(activeLead.phone || "No phone (" + activeLead.leadId + ")")}</div>

    <div style="display:flex; gap:8px; flex-wrap:wrap; margin:12px 0;">
      <button class="btn btn-primary btn-sm" onclick="logFollowUp('${escHtml(activeLead.leadId)}', 'WhatsApp')">+ WhatsApp</button>
      <button class="btn btn-primary btn-sm" onclick="logFollowUp('${escHtml(activeLead.leadId)}', 'Call')">+ Call</button>
      <button class="btn btn-outline btn-sm" onclick="logFollowUp('${escHtml(activeLead.leadId)}', 'In-person')">+ Tour/Visit</button>
      <button class="btn btn-outline btn-sm" onclick="openEditLeadPhone('${escHtml(activeLead.leadId)}')">Edit Phone</button>
    </div>

    <div class="hairline"></div>

    <div style="display:flex; gap:8px; flex-wrap:wrap;">
      <button class="btn btn-success-soft btn-sm" onclick="markLeadWon('${escHtml(activeLead.leadId)}')">Deal Won</button>
      <button class="btn btn-danger-soft btn-sm" onclick="openMarkLostModal('${escHtml(activeLead.leadId)}')">Mark Lost (${canChooseNoResponse ? "3+ OK" : "Need 3 touches for No Response"})</button>
      ${linkedContract
        ? `<button class="btn btn-outline btn-sm" onclick="jumpToContract('${escHtml(linkedContract.contractId)}')">View Linked Contract (${escHtml(linkedContract.status || "ONGOING")})</button>`
        : `<button class="btn btn-outline btn-sm" onclick="openVirtualOfficeModal('${escHtml(activeLead.leadId)}')">Create Virtual Office Contract</button>`}
    </div>
  `;
}

window.jumpToLead = (leadId) => {
  const lead = SMStore.db.crm.find((l) => l.leadId === leadId);
  state.crmStage = lead ? lead.stage : "ONGOING";
  state.selectedLeadId = leadId;
  document.querySelectorAll("#crmStageTabs .period-chip").forEach((x) => x.classList.toggle("active", x.dataset.stage === state.crmStage));
  renderCRM();
};

window.jumpToContract = (contractId) => {
  state.crmStage = "CONTRACTS";
  state.selectedContractId = contractId;
  document.querySelectorAll("#crmStageTabs .period-chip").forEach((x) => x.classList.toggle("active", x.dataset.stage === "CONTRACTS"));
  renderCRM();
};

window.selectContract = (id) => { state.selectedContractId = id; renderCRM(); };
window.selectLead = (id) => { state.selectedLeadId = id; renderCRM(); };

window.downloadContractById = (contractId) => {
  const c = getAllContractsCombined().find((x) => x.contractId === contractId);
  if (c) SMContractPDF.downloadPdf(c);
};

window.logContractFollowUp = (contractId) => {
  const c = (SMStore.db.draftContracts || []).find((x) => x.contractId === contractId);
  if (!c) return;
  c.contactCount = Number(c.contactCount || 1) + 1;
  c.lastContactedAt = new Date().toISOString();
  SMStore.upsertLocalOnly("draftContracts", "contractId", c);

  const lead = SMStore.db.crm.find((l) => l.leadId === c.linkedLeadId);
  if (lead) {
    SMStore.upsert("CRM", "crm", "leadId", {
      ...lead,
      contactCount: c.contactCount,
      lastContactedAt: c.lastContactedAt,
      lastContactMethod: "Contract Follow-up",
      notes: "CONTRACT_JSON:" + JSON.stringify(c)
    });
  }
  renderCRM();
  showToast("Contract follow-up logged (Turns Green).");
};

window.openMarkContractWonModal = (contractId) => {
  const c = getAllContractsCombined().find((x) => x.contractId === contractId);
  if (!c) return;
  const totalDue = Number(c.annualRent || 0) + Number(c.servicesFee || 0) + Number(c.securityDeposit || 0);

  openModal(`Mark Contract WON — ${c.tradeName}`, `
    <p class="muted-text" style="margin-top:0;">Marking this contract as WON will log the payment into Accounting and push the contract to Google Sheets.</p>
    <div class="form-grid">
      <div>
        <label class="field-label">Amount Received (EGP) *</label>
        <input type="number" id="cwAmt" class="field-input" value="${totalDue}" />
      </div>
      <div>
        <label class="field-label">Payment Method *</label>
        <select id="cwMethod" class="field-input">
          <option value="CASH">Cash</option>
          <option value="INSTAPAY">InstaPay</option>
          <option value="VODAFONE_CASH">Vodafone Cash</option>
        </select>
      </div>
      <div class="form-full">
        <button class="btn btn-success-soft btn-full" id="confirmContractWonBtn">Confirm WON &amp; Log to Sheet + Accounting</button>
      </div>
    </div>
  `);

  document.getElementById("confirmContractWonBtn").onclick = () => {
    const amt = Number(document.getElementById("cwAmt").value || 0);
    const method = document.getElementById("cwMethod").value;
    const staff = getActiveStaffInCharge();
    const wonRec = { ...c, status: "WON" };

    // Remove from local drafts & push to finalized Google Sheet CONTRACTS
    SMStore.db.draftContracts = (SMStore.db.draftContracts || []).filter((d) => d.contractId !== contractId);
    SMStore.saveDB();
    SMStore.upsert("CONTRACTS", "contracts", "contractId", wonRec);

    // Log Money In to Accounting
    SMStore.upsert("ACCOUNTING", "accounting", "txId", {
      txId: genId("TX"), timestamp: new Date().toISOString(), date: todayISO(), type: "IN",
      category: "Virtual Office Contract", amount: amt, method,
      details: `${c.tradeName} (${c.repName}) — Office #${c.officeNumber}`,
      linkedClientId: c.clientPhone || c.linkedLeadId || "", linkedRefId: c.contractId, staffName: staff
    });

    // Update linked CRM lead to WON
    const lead = SMStore.db.crm.find((l) => l.leadId === c.linkedLeadId);
    if (lead) {
      SMStore.upsert("CRM", "crm", "leadId", { ...lead, stage: "WON", notes: `Won Contract ${c.contractId}` });
    }

    closeModal();
    renderAll();
    showToast("Contract marked WON, saved to Google Sheet & Accounting!");
  };
};

window.openMarkContractLostModal = (contractId) => {
  const c = (SMStore.db.draftContracts || []).find((x) => x.contractId === contractId);
  if (!c) return;
  const canNoResp = Number(c.contactCount || 1) >= 3;
  openModal(`Mark Contract LOST — ${c.tradeName}`, `
    <label class="field-label">Reason *</label>
    <select id="clReason" class="field-input" style="margin-bottom:10px;">
      <option value="">Select reason...</option>
      <option value="NO_RESPONSE" ${!canNoResp ? "disabled" : ""}>No response ${!canNoResp ? "(Locked: requires 3+ contacts)" : ""}</option>
      <option value="NOT_GOOD_FIT">Not a good fit</option>
      <option value="OTHER">Other</option>
    </select>
    <label class="field-label">Details *</label>
    <textarea id="clDetails" class="field-input" rows="2"></textarea>
    <button class="btn btn-danger-soft" style="margin-top:12px;" id="confirmClBtn">Confirm Lost</button>
  `);
  document.getElementById("confirmClBtn").onclick = () => {
    const reason = document.getElementById("clReason").value;
    const details = document.getElementById("clDetails").value.trim();
    if (!reason || ((reason === "NOT_GOOD_FIT" || reason === "OTHER") && details.length < 3)) {
      return showToast("Select reason & provide explanation.");
    }
    const lostC = { ...c, status: "LOST", lostReason: reason, lostDetails: details };
    SMStore.upsertLocalOnly("draftContracts", "contractId", lostC);
    const lead = SMStore.db.crm.find((l) => l.leadId === c.linkedLeadId);
    if (lead) {
      SMStore.upsert("CRM", "crm", "leadId", {
        ...lead, stage: "LOST", lostReason: reason, lostDetails: details, notes: "CONTRACT_JSON:" + JSON.stringify(lostC)
      });
    }
    closeModal();
    renderCRM();
  };
};

window.logFollowUp = (leadId, method) => {
  const lead = SMStore.db.crm.find((l) => l.leadId === leadId);
  if (!lead) return;
  SMStore.upsert("CRM", "crm", "leadId", {
    ...lead,
    contactCount: Number(lead.contactCount || 0) + 1,
    lastContactedAt: new Date().toISOString(),
    lastContactMethod: method
  });
  renderCRM();
  showToast(`Logged ${method} follow-up.`);
};

window.markLeadWon = (leadId) => {
  const lead = SMStore.db.crm.find((l) => l.leadId === leadId);
  if (!lead) return;
  SMStore.upsert("CRM", "crm", "leadId", { ...lead, stage: "WON" });
  renderAll();
  showToast(`Marked ${lead.name} as WON.`);
};

window.openEditLeadPhone = (leadId) => {
  const lead = SMStore.db.crm.find((l) => l.leadId === leadId);
  openModal("Edit Phone", `
    <label class="field-label">Phone Number</label>
    <input type="tel" id="updLeadPhone" class="field-input" value="${escHtml(lead.phone || "")}" />
    <button class="btn btn-primary" style="margin-top:12px;" id="saveLeadPhoneBtn">Save</button>
  `);
  document.getElementById("saveLeadPhoneBtn").onclick = () => {
    const ph = normalizePhone(document.getElementById("updLeadPhone").value);
    SMStore.upsert("CRM", "crm", "leadId", { ...lead, phone: ph, clientId: ph || lead.leadId });
    closeModal();
    renderCRM();
  };
};

window.openMarkLostModal = (leadId) => {
  const lead = SMStore.db.crm.find((l) => l.leadId === leadId);
  const canNoResp = Number(lead.contactCount || 0) >= 3;
  openModal(`Mark Lost — ${lead.name}`, `
    <label class="field-label">Reason *</label>
    <select id="lostReasonSel" class="field-input" style="margin-bottom:10px;">
      <option value="">Select reason...</option>
      <option value="NO_RESPONSE" ${!canNoResp ? "disabled" : ""}>No response ${!canNoResp ? "(Locked: requires 3+ contacts)" : ""}</option>
      <option value="NOT_GOOD_FIT">Not a good fit (Explain what they needed)</option>
      <option value="OTHER">Other (Must write reason)</option>
    </select>
    <label class="field-label">Explanation *</label>
    <textarea id="lostDetailsInp" class="field-input" rows="3"></textarea>
    <button class="btn btn-danger-soft" style="margin-top:12px;" id="confirmLostBtn">Confirm Lost</button>
  `);
  document.getElementById("confirmLostBtn").onclick = () => {
    const reason = document.getElementById("lostReasonSel").value;
    const details = document.getElementById("lostDetailsInp").value.trim();
    if (!reason || ((reason === "NOT_GOOD_FIT" || reason === "OTHER") && details.length < 3)) {
      return showToast("Reason and explanation are mandatory.");
    }
    SMStore.upsert("CRM", "crm", "leadId", { ...lead, stage: "LOST", lostReason: reason, lostDetails: details });
    closeModal();
    renderAll();
  };
};

function openNewLeadModal() {
  openModal("New Lead", `
    <div class="form-grid">
      <div>
        <label class="field-label">Name *</label>
        <input type="text" id="nlName" class="field-input" />
      </div>
      <div>
        <label class="field-label">Phone (Optional if DM only)</label>
        <input type="tel" id="nlPhone" class="field-input" placeholder="010..." />
      </div>
      <div>
        <label class="field-label">Source *</label>
        <select id="nlSource" class="field-input">
          <option value="WhatsApp">WhatsApp</option>
          <option value="Instagram">Instagram</option>
          <option value="Facebook">Facebook</option>
          <option value="Referral">Friend / Referral</option>
          <option value="Walk-in">Walk-in / Tour</option>
          <option value="Google Maps">Google Maps</option>
        </select>
      </div>
      <div>
        <label class="field-label">Service *</label>
        <select id="nlService" class="field-input">
          <option value="Common Space">Common Space</option>
          <option value="Private Office">Private Office (8k+ EGP)</option>
          <option value="Virtual Office">Virtual Office (3500 EGP/yr)</option>
          <option value="Meeting Room">Meeting Room</option>
          <option value="Classroom">Classroom</option>
          <option value="Auditorium">Auditorium</option>
        </select>
      </div>
      <div class="form-full">
        <label class="field-label">Point of Contact *</label>
        <input type="text" id="nlManager" class="field-input" value="${escHtml(getActiveStaffInCharge())}" />
      </div>
      <div class="form-full">
        <button class="btn btn-primary btn-full" id="saveNewLeadBtn">Create Lead</button>
      </div>
    </div>
  `);
  document.getElementById("saveNewLeadBtn").onclick = () => {
    const name = document.getElementById("nlName").value.trim();
    const phone = normalizePhone(document.getElementById("nlPhone").value);
    const mgr = document.getElementById("nlManager").value.trim();
    if (!name || !mgr) return showToast("Name and Point of Contact required.");
    const leadId = genId("LEAD");
    SMStore.upsert("CRM", "crm", "leadId", {
      leadId, createdAt: new Date().toISOString(), name, phone, clientId: phone || leadId,
      source: document.getElementById("nlSource").value,
      serviceInquired: document.getElementById("nlService").value,
      stage: "ONGOING", contactCount: 1, lastContactedAt: new Date().toISOString(),
      lastContactMethod: document.getElementById("nlSource").value,
      lostReason: "", lostDetails: "", accountManager: mgr, notes: ""
    });
    state.selectedLeadId = leadId;
    closeModal();
    renderCRM();
  };
}

function openVirtualOfficeModal(linkedLeadId = "") {
  const lead = linkedLeadId ? SMStore.db.crm.find((l) => l.leadId === linkedLeadId) : null;
  const daysAr = ["الأحد", "الإثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];
  const d = new Date();
  const nextYear = new Date(d);
  nextYear.setFullYear(nextYear.getFullYear() + 1);
  const fmtSlash = (dt) => `${dt.getDate()}/${dt.getMonth() + 1}/${dt.getFullYear()}`;

  openModal("New Virtual Office Contract (Linked to CRM)", `
    <p class="muted-text" style="margin-top:0;">Created as <strong>ONGOING</strong> in CRM until marked <strong>WON</strong> (won contracts push to Google Sheets &amp; Accounting).</p>
    <div class="form-grid">
      <div>
        <label class="field-label">Day (Arabic)</label>
        <input type="text" id="voDay" class="field-input" value="${daysAr[d.getDay()]}" />
      </div>
      <div>
        <label class="field-label">Contract Date</label>
        <input type="text" id="voDate" class="field-input" value="${fmtSlash(d)}" />
      </div>
      <div>
        <label class="field-label">Trade Name (الاسم التجاري) *</label>
        <input type="text" id="voTrade" class="field-input" />
      </div>
      <div>
        <label class="field-label">Activity (النشاط التجاري) *</label>
        <input type="text" id="voActivity" class="field-input" />
      </div>
      <div>
        <label class="field-label">Client Rep Name (يمثلها السيد/) *</label>
        <input type="text" id="voRep" class="field-input" value="${escHtml(lead?.name || "")}" />
      </div>
      <div>
        <label class="field-label">Client Phone (Links to CRM)</label>
        <input type="tel" id="voPhone" class="field-input" value="${escHtml(lead?.phone || "")}" placeholder="010..." />
      </div>
      <div>
        <label class="field-label">National ID / Passport *</label>
        <input type="text" id="voId" class="field-input" />
      </div>
      <div>
        <label class="field-label">Office #</label>
        <input type="text" id="voOffice" class="field-input" value="2" />
      </div>
      <div>
        <label class="field-label">Start Date</label>
        <input type="text" id="voStart" class="field-input" value="${fmtSlash(d)}" />
      </div>
      <div>
        <label class="field-label">End Date</label>
        <input type="text" id="voEnd" class="field-input" value="${fmtSlash(nextYear)}" />
      </div>
      <div>
        <label class="field-label">Annual Rent (EGP)</label>
        <input type="number" id="voRent" class="field-input" value="3500" />
      </div>
      <div>
        <label class="field-label">Services / Deposit (EGP)</label>
        <div style="display:flex; gap:6px;">
          <input type="number" id="voServices" class="field-input" value="0" title="Services" />
          <input type="number" id="voDeposit" class="field-input" value="0" title="Deposit" />
        </div>
      </div>
      <div class="form-full">
        <button class="btn btn-primary btn-full" id="generateVoPdfBtn">Save Draft to CRM &amp; Download PDF</button>
      </div>
    </div>
  `);

  document.getElementById("generateVoPdfBtn").onclick = async () => {
    const tradeName = document.getElementById("voTrade").value.trim();
    const repName = document.getElementById("voRep").value.trim();
    const nationalIdOrPassport = document.getElementById("voId").value.trim();
    const phone = normalizePhone(document.getElementById("voPhone").value);
    const staff = getActiveStaffInCharge();
    if (!tradeName || !repName || !nationalIdOrPassport) {
      return showToast("Trade Name, Rep Name, and ID/Passport are required.");
    }

    const contractId = genId("VO");
    const targetLeadId = linkedLeadId || genId("LEAD");
    const rec = {
      contractId,
      createdAt: new Date().toISOString(),
      lastContactedAt: new Date().toISOString(),
      contactCount: lead ? Number(lead.contactCount || 1) : 1,
      status: "ONGOING",
      dayNameAr: document.getElementById("voDay").value,
      contractDate: document.getElementById("voDate").value,
      startDate: document.getElementById("voStart").value,
      endDate: document.getElementById("voEnd").value,
      officeNumber: document.getElementById("voOffice").value,
      tradeName,
      commercialActivity: document.getElementById("voActivity").value.trim(),
      officeActivity: document.getElementById("voActivity").value.trim(),
      repName,
      clientPhone: phone,
      nationalIdOrPassport,
      annualRent: document.getElementById("voRent").value,
      servicesFee: document.getElementById("voServices").value,
      securityDeposit: document.getElementById("voDeposit").value,
      staffName: staff,
      linkedLeadId: targetLeadId
    };

    // Save locally as ONGOING draft + link on CRM_Leads (NOT sent to Contracts Sheet or Accounting yet!)
    SMStore.upsertLocalOnly("draftContracts", "contractId", rec);

    const existingLead = SMStore.db.crm.find((l) => l.leadId === targetLeadId);
    SMStore.upsert("CRM", "crm", "leadId", {
      ...(existingLead || {}),
      leadId: targetLeadId,
      createdAt: existingLead?.createdAt || new Date().toISOString(),
      name: `${repName} (${tradeName})`,
      phone: phone || existingLead?.phone || "",
      clientId: phone || existingLead?.clientId || targetLeadId,
      source: existingLead?.source || "Walk-in",
      serviceInquired: "Virtual Office",
      stage: "ONGOING",
      contactCount: rec.contactCount,
      lastContactedAt: new Date().toISOString(),
      lastContactMethod: "Contract Drafted",
      lostReason: "",
      lostDetails: "",
      accountManager: existingLead?.accountManager || staff,
      notes: "CONTRACT_JSON:" + JSON.stringify(rec)
    });

    state.selectedContractId = contractId;
    closeModal();
    await SMContractPDF.downloadPdf(rec);
    jumpToContract(contractId);
    showToast("Contract PDF downloaded & linked as Ongoing in CRM!");
  };
}

/* ---------------- Tab 4: Calendar & Bookings ---------------- */
function renderCalendar() {
  const y = state.calYear;
  const m = state.calMonth;
  const firstDay = new Date(y, m, 1);
  const daysInMonth = new Date(y, m + 1, 0).getDate();
  const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  document.getElementById("calMonthLabel").textContent = `${monthNames[m]} ${y}`;

  const grid = document.getElementById("calMonthGrid");
  const heads = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => `<div class="cal-day-head">${d}</div>`).join("");
  let cells = "";
  for (let i = 0; i < firstDay.getDay(); i++) cells += `<div></div>`;

  const today = todayISO();
  for (let day = 1; day <= daysInMonth; day++) {
    const iso = `${y}-${String(m + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    const dayBookings = SMStore.db.calendar.filter((b) => b.date === iso && b.status !== "CANCELLED");
    cells += `
      <div class="cal-cell ${iso === today ? "today" : ""}" onclick="openNewBookingModal('${iso}')">
        <strong>${day}</strong>
        ${dayBookings.map((b) => `<span class="cal-dot-tag">${escHtml(b.startTime)} ${escHtml(b.space)}</span>`).join("")}
      </div>
    `;
  }
  grid.innerHTML = heads + cells;

  const upcoming = SMStore.db.calendar
    .filter((b) => b.status !== "CANCELLED" && b.date >= today)
    .sort((a, b) => (a.date + a.startTime).localeCompare(b.date + b.startTime));

  document.getElementById("upcomingBookingsList").innerHTML = upcoming.length === 0
    ? `<div class="empty-state">No upcoming bookings.</div>`
    : upcoming.map((b) => `
      <div class="clean-row">
        <div>
          <div class="clean-row-main">${escHtml(b.space)} — ${escHtml(b.clientName)} (${escHtml(b.clientPhone)})</div>
          <div class="clean-row-sub">${escHtml(b.date)} • ${escHtml(b.startTime)}–${escHtml(b.endTime)} • Total: ${b.totalPrice} EGP • Deposit: ${b.depositPaid || 0} EGP</div>
        </div>
        <span class="status-chip chip-green">${escHtml(b.status)}</span>
      </div>
    `).join("");
}

function openNewBookingModal(prefillDate = todayISO()) {
  openModal("New Reservation (Syncs to Google Calendar)", `
    <div class="form-grid">
      <div>
        <label class="field-label">Space *</label>
        <select id="bkSpace" class="field-input">
          <option value="MEETING_ROOM">Meeting Room (100/200 hr)</option>
          <option value="CLASSROOM">Classroom (100/200 hr)</option>
          <option value="AUDITORIUM">Auditorium (300/hr, 50% Deposit)</option>
        </select>
      </div>
      <div>
        <label class="field-label">Date *</label>
        <input type="date" id="bkDate" class="field-input" value="${escHtml(prefillDate)}" />
      </div>
      <div>
        <label class="field-label">Start *</label>
        <input type="time" id="bkStart" class="field-input" value="14:00" />
      </div>
      <div>
        <label class="field-label">End *</label>
        <input type="time" id="bkEnd" class="field-input" value="16:00" />
      </div>
      <div>
        <label class="field-label">Client Name *</label>
        <input type="text" id="bkName" class="field-input" />
      </div>
      <div>
        <label class="field-label">Phone *</label>
        <input type="tel" id="bkPhone" class="field-input" placeholder="010..." />
      </div>
      <div>
        <label class="field-label">Group Size</label>
        <input type="number" id="bkGroup" class="field-input" value="5" />
      </div>
      <div>
        <label class="field-label">Total Price (EGP)</label>
        <input type="number" id="bkTotal" class="field-input" value="200" />
      </div>
      <div class="form-full">
        <label class="field-label">Deposit Status</label>
        <select id="bkDepositStatus" class="field-input">
          <option value="NONE">No Deposit Paid Yet</option>
          <option value="PAID">Deposit Received &amp; Confirmed</option>
        </select>
      </div>
      <div id="bkDepositWrap" class="form-grid form-full hidden" style="padding:10px; background:var(--ivory); border-radius:8px;">
        <div>
          <label class="field-label">Deposit Amount (EGP) *</label>
          <input type="number" id="bkDepositAmt" class="field-input" value="100" />
        </div>
        <div>
          <label class="field-label">Method *</label>
          <select id="bkDepositMethod" class="field-input">
            <option value="CASH">Cash</option>
            <option value="INSTAPAY">InstaPay</option>
            <option value="VODAFONE_CASH">Vodafone Cash</option>
          </select>
        </div>
        <div class="form-full" style="display:flex; gap:8px; align-items:center;">
          <input type="checkbox" id="bkDepositConfirm" />
          <label for="bkDepositConfirm" style="font-weight:700; font-size:13px;">Confirm money was received</label>
        </div>
      </div>
      <div class="form-full">
        <label class="field-label">Notes</label>
        <input type="text" id="bkNotes" class="field-input" />
      </div>
      <div class="form-full">
        <button class="btn btn-primary btn-full" id="saveBookingBtn">Save Reservation</button>
      </div>
    </div>
  `);

  function autoPriceBooking() {
    const sp = document.getElementById("bkSpace").value;
    const grp = Number(document.getElementById("bkGroup").value || 1);
    const s = document.getElementById("bkStart").value;
    const e = document.getElementById("bkEnd").value;
    if (s && e) {
      const d1 = new Date(`2026-01-01T${s}:00`);
      const d2 = new Date(`2026-01-01T${e}:00`);
      const hrs = Math.max(1, Math.ceil((d2 - d1) / 3600000));
      const tot = priceSegment(sp, hrs, false, grp);
      document.getElementById("bkTotal").value = tot;
      if (sp === "AUDITORIUM") document.getElementById("bkDepositAmt").value = Math.round(tot * 0.5);
    }
  }
  ["bkSpace", "bkStart", "bkEnd", "bkGroup"].forEach((id) => document.getElementById(id).addEventListener("change", autoPriceBooking));

  document.getElementById("bkDepositStatus").addEventListener("change", (e) => {
    document.getElementById("bkDepositWrap").classList.toggle("hidden", e.target.value !== "PAID");
  });

  document.getElementById("saveBookingBtn").onclick = () => {
    const clientName = document.getElementById("bkName").value.trim();
    const clientPhone = normalizePhone(document.getElementById("bkPhone").value);
    const staff = getActiveStaffInCharge();
    if (!clientName || !clientPhone) return showToast("Name and phone required.");

    const hasDep = document.getElementById("bkDepositStatus").value === "PAID";
    let depositPaid = 0;
    let depositMethod = "";
    if (hasDep) {
      if (!document.getElementById("bkDepositConfirm").checked) return showToast("Confirm money received checkbox.");
      depositPaid = Number(document.getElementById("bkDepositAmt").value || 0);
      depositMethod = document.getElementById("bkDepositMethod").value;
    }

    const booking = {
      bookingId: genId("BK"),
      space: document.getElementById("bkSpace").value,
      date: document.getElementById("bkDate").value,
      startTime: document.getElementById("bkStart").value,
      endTime: document.getElementById("bkEnd").value,
      groupSize: Number(document.getElementById("bkGroup").value || 1),
      clientName, clientPhone,
      totalPrice: Number(document.getElementById("bkTotal").value || 0),
      depositPaid, depositMethod,
      depositConfirmedBy: hasDep ? staff : "",
      depositConfirmedAt: hasDep ? new Date().toISOString() : "",
      status: "CONFIRMED", googleEventId: "",
      notes: document.getElementById("bkNotes").value.trim(),
      staffName: staff
    };

    SMStore.upsert("CALENDAR", "calendar", "bookingId", booking);

    if (hasDep && depositPaid > 0) {
      SMStore.upsert("ACCOUNTING", "accounting", "txId", {
        txId: genId("TX"), timestamp: new Date().toISOString(), date: todayISO(), type: "IN",
        category: "Deposit", amount: depositPaid, method: depositMethod,
        details: `Deposit ${booking.space} (${booking.date}) - ${clientName}`,
        linkedClientId: clientPhone, linkedRefId: booking.bookingId, staffName: staff
      });
    }

    closeModal();
    renderAll();
    showToast("Reservation saved!");
  };
}

/* ---------------- Tab 5: Accounting ---------------- */
function renderAccounting() {
  const bals = { CASH: 0, INSTAPAY: 0, VODAFONE_CASH: 0 };
  SMStore.db.accounting.forEach((tx) => {
    const amt = Number(tx.amount || 0);
    const sign = tx.type === "IN" ? 1 : -1;
    if (bals[tx.method] !== undefined) bals[tx.method] += sign * amt;
  });

  document.getElementById("balCash").textContent = bals.CASH.toLocaleString();
  document.getElementById("balInstapay").textContent = bals.INSTAPAY.toLocaleString();
  document.getElementById("balVodafone").textContent = bals.VODAFONE_CASH.toLocaleString();
  document.getElementById("balTotal").textContent = (bals.CASH + bals.INSTAPAY + bals.VODAFONE_CASH).toLocaleString();

  const methodF = document.getElementById("accMethodFilter").value;
  const dateF = document.getElementById("accDateFilter").value;

  const rows = SMStore.db.accounting.filter((tx) => {
    if (state.accTypeFilter !== "ALL" && tx.type !== state.accTypeFilter) return false;
    if (methodF !== "ALL" && tx.method !== methodF) return false;
    if (dateF && tx.date !== dateF) return false;
    return true;
  });

  document.getElementById("accountingTbody").innerHTML = rows.length === 0
    ? `<tr><td colspan="7" class="empty-state">No transactions found.</td></tr>`
    : rows.map((tx) => `
      <tr>
        <td>${escHtml(tx.date)}</td>
        <td><span class="status-chip ${tx.type === "IN" ? "chip-green" : "chip-red"}">${escHtml(tx.type)}</span></td>
        <td>${escHtml(tx.category)}</td>
        <td>${escHtml(tx.method)}</td>
        <td><strong>${Number(tx.amount).toLocaleString()} EGP</strong></td>
        <td title="${escHtml(tx.details || "")}">${escHtml(tx.details || "—")}</td>
        <td>${escHtml(tx.staffName || "—")}</td>
      </tr>
    `).join("");
}

function openTransactionModal(type) {
  const cats = type === "IN"
    ? IN_CATEGORIES.map((c) => `<option value="${c.val}">${c.val} — ${c.ar}</option>`).join("")
    : OUT_CATEGORIES.map((c) => `<option value="${c.val}">${c.val} (${c.en})</option>`).join("");

  openModal(type === "IN" ? "New Money In" : "New Money Out", `
    <div class="form-grid">
      <div>
        <label class="field-label">Amount (EGP) *</label>
        <input type="number" id="txAmt" class="field-input" min="1" />
      </div>
      <div>
        <label class="field-label">Payment Method *</label>
        <select id="txMethod" class="field-input">
          <option value="CASH">Cash Drawer</option>
          <option value="INSTAPAY">InstaPay</option>
          <option value="VODAFONE_CASH">Vodafone Cash</option>
        </select>
      </div>
      <div class="form-full">
        <label class="field-label">${type === "IN" ? "Source *" : "Category *"}</label>
        <select id="txCat" class="field-input">${cats}</select>
      </div>
      <div class="form-full">
        <label class="field-label">Details (Mandatory if Other / أخرى)</label>
        <textarea id="txDetails" class="field-input" rows="2"></textarea>
      </div>
      <div>
        <label class="field-label">Customer Phone (Optional)</label>
        <input type="tel" id="txClientPhone" class="field-input" placeholder="010..." />
      </div>
      <div>
        <label class="field-label">Carried Out By *</label>
        <input type="text" id="txStaff" class="field-input" value="${escHtml(getActiveStaffInCharge())}" />
      </div>
      <div class="form-full">
        <button class="btn ${type === "IN" ? "btn-success-soft" : "btn-primary"} btn-full" id="saveTxBtn">Save Transaction</button>
      </div>
    </div>
  `);

  document.getElementById("saveTxBtn").onclick = () => {
    const amount = Number(document.getElementById("txAmt").value || 0);
    const category = document.getElementById("txCat").value;
    const details = document.getElementById("txDetails").value.trim();
    const staff = document.getElementById("txStaff").value.trim();

    if (amount <= 0) return showToast("Enter a valid amount.");
    if ((category === "أخرى" || category === "Other") && !details) return showToast("Details mandatory for Other.");
    if (!staff) return showToast("Staff name mandatory.");

    SMStore.upsert("ACCOUNTING", "accounting", "txId", {
      txId: genId("TX"), timestamp: new Date().toISOString(), date: todayISO(),
      type, category, amount,
      method: document.getElementById("txMethod").value,
      details,
      linkedClientId: normalizePhone(document.getElementById("txClientPhone").value),
      linkedRefId: "",
      staffName: staff
    });
    closeModal();
    renderAll();
    showToast(`${type}: ${amount} EGP recorded.`);
  };
}

/* ---------------- Notifications, 2-Field Reminders & iPhone Popup ---------------- */
function pushNotification(notifObj) {
  SMStore.db.reminders = SMStore.db.reminders || [];
  if (SMStore.db.reminders.some((r) => r.id === notifObj.id)) return;
  SMStore.db.reminders.unshift({
    id: notifObj.id,
    dueAt: notifObj.dueAt || new Date().toISOString(),
    title: notifObj.title,
    note: notifObj.note || "",
    targetTab: notifObj.targetTab || "overview",
    targetId: notifObj.targetId || "",
    read: false,
    dismissed: false,
    firedPopup: true
  });
  SMStore.saveDB();
  showDynamicBanner(notifObj.title, notifObj.note, () => handleNotificationClick(notifObj.id));
  renderNotifications();
}

function handleNotificationClick(notifId) {
  const list = SMStore.db.reminders || [];
  const item = list.find((r) => r.id === notifId);
  if (!item) return;
  item.read = true;
  SMStore.saveDB();
  document.getElementById("notifDropdown").classList.add("hidden");

  if (item.targetTab) switchTab(item.targetTab);
  if (item.targetTab === "crm" && item.targetId) jumpToLead(item.targetId);
  renderNotifications();
}

window.dismissNotification = (e, notifId) => {
  e.stopPropagation();
  const list = SMStore.db.reminders || [];
  const item = list.find((r) => r.id === notifId);
  if (item) item.dismissed = true;
  SMStore.saveDB();
  renderNotifications();
};

function renderNotifications() {
  const now = Date.now();
  const today = todayISO();

  // Ensure upcoming calendar reservations generate an 8-hour recurring alert
  const upcomingBookings = SMStore.db.calendar.filter((b) => b.status !== "CANCELLED" && b.date >= today);
  const last8hr = Number(localStorage.getItem("sm_last_8hr_alert") || 0);
  if (upcomingBookings.length > 0 && now - last8hr > 8 * 60 * 60 * 1000) {
    localStorage.setItem("sm_last_8hr_alert", String(now));
    const nextB = upcomingBookings[0];
    pushNotification({
      id: `BK-REM-${nextB.bookingId}-${Math.floor(now / (8 * 3600000))}`,
      title: `Upcoming ${nextB.space}: ${nextB.clientName}`,
      note: `${nextB.date} at ${nextB.startTime} — Check Calendar to avoid double-booking`,
      targetTab: "calendar",
      dueAt: new Date().toISOString()
    });
  }

  // Check due custom reminders
  (SMStore.db.reminders || []).forEach((r) => {
    if (!r.dismissed && !r.firedPopup && r.dueAt && new Date(r.dueAt).getTime() <= now) {
      r.firedPopup = true;
      SMStore.saveDB();
      showDynamicBanner("Reminder", r.note || r.title, () => handleNotificationClick(r.id));
    }
  });

  const visible = (SMStore.db.reminders || []).filter((r) => !r.dismissed && (!r.dueAt || new Date(r.dueAt).getTime() <= now));
  const unreadCount = visible.filter((r) => !r.read).length;

  const countEl = document.getElementById("notifCount");
  countEl.textContent = unreadCount;
  countEl.classList.toggle("hidden", unreadCount === 0);

  document.getElementById("notifList").innerHTML = visible.length === 0
    ? `<div class="muted-text" style="padding:8px 0;">No notifications.</div>`
    : visible.map((it) => `
      <div class="notif-item ${it.read ? "" : "unread"}" onclick="handleNotificationClick('${escHtml(it.id)}')">
        <div style="min-width:0;">
          <div>${escHtml(it.title)}</div>
          ${it.note ? `<div class="muted-text">${escHtml(it.note)}</div>` : ""}
        </div>
        <button type="button" class="notif-dismiss" onclick="dismissNotification(event, '${escHtml(it.id)}')" title="Remove">✕</button>
      </div>
    `).join("");
}

/**
 * Simplified 2-Field Reminder Modal (Date & Time + Note)
 */
function openAddReminderModal() {
  document.getElementById("notifDropdown").classList.add("hidden");
  const d = new Date(Date.now() + 30 * 60000);
  const localVal = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}T${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;

  openModal("New Reminder", `
    <div class="form-grid">
      <div class="form-full">
        <label class="field-label">Date &amp; Time *</label>
        <input type="datetime-local" id="remDue" class="field-input" value="${localVal}" />
      </div>
      <div class="form-full">
        <label class="field-label">Note *</label>
        <input type="text" id="remNote" class="field-input" placeholder="e.g. Call Ahmed about Meeting Room..." />
      </div>
      <div class="form-full">
        <button class="btn btn-primary btn-full" id="saveRemBtn">Save Reminder</button>
      </div>
    </div>
  `);
  document.getElementById("saveRemBtn").onclick = () => {
    const due = document.getElementById("remDue").value;
    const note = document.getElementById("remNote").value.trim();
    if (!due || !note) return showToast("Enter Date/Time and Note.");
    const dueIso = new Date(due).toISOString();
    SMStore.db.reminders = SMStore.db.reminders || [];
    SMStore.db.reminders.unshift({
      id: genId("REM"),
      dueAt: dueIso,
      title: `Reminder (${due.replace("T", " ")})`,
      note,
      targetTab: state.activeTab,
      read: false,
      dismissed: false,
      firedPopup: false
    });
    SMStore.saveDB();
    closeModal();
    renderNotifications();
    showToast("Reminder scheduled.");
  };
}

function openQuickJumpModal() {
  openModal("Quick Jump (Ctrl + K)", `
    <div style="display:flex; gap:8px; flex-wrap:wrap; margin-bottom:12px;">
      <button class="btn btn-outline btn-sm" onclick="closeModal();switchTab('overview')">Overview</button>
      <button class="btn btn-outline btn-sm" onclick="closeModal();switchTab('live')">Live &amp; Activity</button>
      <button class="btn btn-outline btn-sm" onclick="closeModal();switchTab('crm')">Sales / CRM</button>
      <button class="btn btn-outline btn-sm" onclick="closeModal();switchTab('calendar')">Calendar</button>
      <button class="btn btn-outline btn-sm" onclick="closeModal();switchTab('accounting')">Accounting</button>
    </div>
    <div style="display:flex; gap:8px; flex-wrap:wrap;">
      <button class="btn btn-primary btn-sm" onclick="closeModal();switchTab('live');openCheckInModal()">+ Check-In</button>
      <button class="btn btn-outline btn-sm" onclick="closeModal();openHandoverBriefingModal()">Shift Briefing</button>
    </div>
  `);
}

function renderAll() {
  if (!SMStore.isUnlocked) return;
  renderOverview();
  if (state.activeTab === "live") renderLive();
  renderCRM();
  renderCalendar();
  renderAccounting();
  renderNotifications();
  SMStore.updateSyncBadge();
}

/* ---------------- Boot & Persistent Auth Restoration ---------------- */
async function enterWorkspace(staffName) {
  state.currentOperator = staffName;
  document.getElementById("authGate").classList.add("hidden");
  document.getElementById("appShell").classList.remove("hidden");

  // Instant zero-lag render from local storage first!
  ensureTodayOpenDay(staffName);
  renderAll();

  // Silent background sync without blocking UI
  SMStore.pullAll(() => {
    ensureTodayOpenDay(staffName);
    renderAll();
  });

  if (state.syncTimer) clearInterval(state.syncTimer);
  const intervalMs = (window.SM_CONFIG && window.SM_CONFIG.SYNC_INTERVAL_MS) || 20000;
  state.syncTimer = setInterval(() => {
    if (SMStore.isUnlocked) {
      SMStore.pullAll(() => {
        const lbl = document.getElementById("activeStaffLabel");
        if (lbl) lbl.textContent = getActiveStaffInCharge();
        renderAll();
      });
      renderNotifications();
    }
  }, intervalMs);
}

document.addEventListener("DOMContentLoaded", () => {
  applyLanguage(window.currentLang);
  document.getElementById("shiftDatePicker").value = todayISO();

  // Set fallback SVG favicon if logo.png is missing
  const fav = document.getElementById("dynamicFavicon");
  const testImg = new Image();
  testImg.onerror = () => { if (fav) fav.href = window.SM_FALLBACK_LOGO; };
  testImg.src = "logo.png";

  // Auth Gate setup
  const existingUrl = SMStore.getWebAppUrl();
  const urlWrap = document.getElementById("authUrlWrap");
  const urlInp = document.getElementById("authUrlInput");
  if (!existingUrl) urlWrap.classList.remove("hidden");
  urlInp.value = existingUrl;

  document.getElementById("toggleBackendUrlBtn").onclick = () => urlWrap.classList.toggle("hidden");
  document.getElementById("authLangBtn").onclick = () => applyLanguage(window.currentLang === "en" ? "ar" : "en");

  document.getElementById("authForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const errEl = document.getElementById("authError");
    const btn = document.getElementById("authSubmitBtn");
    errEl.classList.add("hidden");
    btn.disabled = true;

    const res = await SMStore.verifyAndUnlock(
      urlInp.value,
      document.getElementById("authPinInput").value,
      document.getElementById("authStaffInput").value
    );
    btn.disabled = false;

    if (!res.ok) {
      errEl.textContent = res.error;
      errEl.classList.remove("hidden");
      return;
    }
    enterWorkspace(res.staff);
  });

  // Navigation & Topbar
  document.querySelectorAll(".nav-tab").forEach((b) => b.addEventListener("click", () => switchTab(b.dataset.tab)));
  document.getElementById("staffSwapBtn").onclick = openShiftSwapModal;
  document.getElementById("ovHandoverBtn").onclick = openShiftSwapModal;
  document.getElementById("briefingBtn").onclick = () => openHandoverBriefingModal();

  // Overview
  document.querySelectorAll("#overviewPeriods .period-chip").forEach((c) => {
    c.addEventListener("click", () => {
      document.querySelectorAll("#overviewPeriods .period-chip").forEach((x) => x.classList.remove("active"));
      c.classList.add("active");
      state.overviewPeriod = c.dataset.period;
      document.getElementById("overviewCustomRange").classList.toggle("hidden", state.overviewPeriod !== "custom");
      renderOverview();
    });
  });
  ["ovFromDate", "ovToDate", "shiftDatePicker"].forEach((id) => {
    document.getElementById(id).addEventListener("change", renderOverview);
  });
  document.getElementById("editDayBtn").onclick = openEditDayModal;
  document.getElementById("endDayBtn").onclick = openEndDayModal;

  // Live & 3D Map
  document.getElementById("newCheckInBtn").onclick = () => openCheckInModal("COMMON", null);
  document.getElementById("customSessionBtn").onclick = openCustomSessionModal;
  document.getElementById("liveSearchInput").addEventListener("input", (e) => handleLiveSearch(e.target.value));
  document.querySelectorAll("[data-fly-space]").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (window.SMMap3D.initialized) window.SMMap3D.flyToSpace(btn.dataset.flySpace);
    });
  });

  // CRM
  document.querySelectorAll("#crmStageTabs .period-chip").forEach((c) => {
    c.addEventListener("click", () => {
      document.querySelectorAll("#crmStageTabs .period-chip").forEach((x) => x.classList.remove("active"));
      c.classList.add("active");
      state.crmStage = c.dataset.stage;
      renderCRM();
    });
  });
  document.getElementById("crmSearchInput").addEventListener("input", renderCRM);
  document.getElementById("newLeadBtn").onclick = openNewLeadModal;
  document.getElementById("openVirtualOfficeBtn").onclick = () => openVirtualOfficeModal("");

  // Calendar
  document.getElementById("newBookingBtn").onclick = () => openNewBookingModal(todayISO());
  document.getElementById("calPrevMonth").onclick = () => {
    state.calMonth--;
    if (state.calMonth < 0) { state.calMonth = 11; state.calYear--; }
    renderCalendar();
  };
  document.getElementById("calNextMonth").onclick = () => {
    state.calMonth++;
    if (state.calMonth > 11) { state.calMonth = 0; state.calYear++; }
    renderCalendar();
  };

  // Accounting
  document.getElementById("newTxInBtn").onclick = () => openTransactionModal("IN");
  document.getElementById("newTxOutBtn").onclick = () => openTransactionModal("OUT");
  document.querySelectorAll("#accTypeFilter .period-chip").forEach((c) => {
    c.addEventListener("click", () => {
      document.querySelectorAll("#accTypeFilter .period-chip").forEach((x) => x.classList.remove("active"));
      c.classList.add("active");
      state.accTypeFilter = c.dataset.type;
      renderAccounting();
    });
  });
  document.getElementById("accMethodFilter").addEventListener("change", renderAccounting);
  document.getElementById("accDateFilter").addEventListener("change", renderAccounting);
  document.getElementById("accClearDate").onclick = () => {
    document.getElementById("accDateFilter").value = "";
    renderAccounting();
  };

  // Utilities, Click-Outside Notification Closing & Shortcuts
  document.getElementById("modalCloseBtn").onclick = closeModal;
  document.getElementById("modalBackdrop").addEventListener("click", (e) => {
    if (e.target.id === "modalBackdrop") closeModal();
  });
  document.getElementById("syncBtn").onclick = () => SMStore.pullAll(() => { renderAll(); showToast("Synced."); });
  document.getElementById("langToggleBtn").onclick = () => {
    applyLanguage(window.currentLang === "en" ? "ar" : "en");
    renderAll();
  };
  document.getElementById("notifBtn").onclick = (e) => {
    e.stopPropagation();
    document.getElementById("notifDropdown").classList.toggle("hidden");
  };
  document.addEventListener("click", (e) => {
    const wrap = document.getElementById("notifWrap");
    const drop = document.getElementById("notifDropdown");
    if (wrap && drop && !wrap.contains(e.target)) {
      drop.classList.add("hidden");
    }
  });
  document.getElementById("addReminderBtn").onclick = openAddReminderModal;
  document.getElementById("quickJumpBtn").onclick = openQuickJumpModal;

  document.addEventListener("keydown", (e) => {
    if (SMStore.isUnlocked && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      openQuickJumpModal();
    }
  });

  // Auto-restore persistent login on same Chrome/device (survives hard refresh!)
  const restored = SMStore.tryRestoreAuth();
  if (restored) {
    enterWorkspace(restored.staff);
  }
});
