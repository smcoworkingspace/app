/**
 * S&M Coworking Space — Main Application Controller
 * Includes: Hard Auth Gate, 10 AM Auto-Open & Locked Shift Handover,
 * Live 3D Map + Custom/Missed Visit Entry, 1st-Visit-Only Source Rule,
 * CRM + Virtual Office PDF, Google Calendar + 8hr Reminders, and Cash Reconciliation.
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
  crmStage: "ONGOING",
  accTypeFilter: "ALL",
  calYear: new Date().getFullYear(),
  calMonth: new Date().getMonth(),
  highlightedSessionId: null,
  currentOperator: "",
  syncTimer: null
};

/* ---------------- Core Utilities ---------------- */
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

function genId(prefix) {
  return `${prefix}-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`;
}

function showToast(msg) {
  const c = document.getElementById("toastContainer");
  if (!c) return;
  const el = document.createElement("div");
  el.className = "toast";
  el.textContent = msg;
  c.appendChild(el);
  setTimeout(() => el.remove(), 4000);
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
  const duration = 1200;
  const start = performance.now();
  function tick(now) {
    const p = Math.min(1, (now - start) / duration);
    const eased = 1 - Math.pow(1 - p, 3);
    el.textContent = Math.round(target * eased).toLocaleString();
    if (p < 1) requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}

/* ---------------- Day Log & Shift Management ---------------- */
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
      handovers: [{ type: "OPEN", staff: loggedInStaff, at: new Date().toISOString() }],
      textNotes: ""
    };
    todayLog = {
      date: today,
      startTime: "10:00", // Operating day opens logically at 10:00 AM
      endTime: "",
      expectedCash: getExpectedCashBalanceUpTo(today),
      countedCash: 0,
      discrepancy: 0,
      status: "OPEN",
      staffName: loggedInStaff,
      notes: JSON.stringify(meta)
    };
    SMStore.upsert("DAY_LOGS", "dayLogs", "date", todayLog);
  } else if (todayLog.status === "OPEN") {
    // Keep existing staff in charge locked unless a shift swap occurs
    const meta = parseDayMeta(todayLog);
    if (!meta.activeStaff) {
      meta.activeStaff = loggedInStaff;
      todayLog.staffName = loggedInStaff;
      todayLog.notes = JSON.stringify(meta);
      SMStore.upsert("DAY_LOGS", "dayLogs", "date", todayLog);
    }
  }

  const inCharge = getActiveStaffInCharge();
  const lbl = document.getElementById("activeStaffLabel");
  if (lbl) lbl.textContent = inCharge;
}

function openShiftSwapModal() {
  const today = todayISO();
  const todayLog = SMStore.db.dayLogs.find((d) => d.date === today);
  const currentInCharge = getActiveStaffInCharge();

  openModal(window.currentLang === "ar" ? "تبديل الوردية وتسليم العهدة" : "Swap Shift & Handover", `
    <p class="muted-text">
      Currently in charge: <strong>${escHtml(currentInCharge)}</strong>.
      Enter the incoming person's name and workspace passcode to transfer control and view the shift briefing.
    </p>
    <div class="form-grid" style="margin-top:12px;">
      <div class="form-full">
        <label class="field-label">Incoming Staff Name *</label>
        <input type="text" id="swapIncomingName" class="field-input" placeholder="e.g. Omar / Sara" />
      </div>
      <div class="form-full">
        <label class="field-label">Workspace Passcode *</label>
        <input type="password" id="swapPinConfirm" class="field-input" placeholder="••••" />
      </div>
      <div class="form-full">
        <button class="btn btn-primary btn-full" id="confirmSwapBtn">Confirm Handover &amp; Open Briefing</button>
      </div>
    </div>
  `);

  document.getElementById("confirmSwapBtn").onclick = async () => {
    const newName = document.getElementById("swapIncomingName").value.trim();
    const pin = document.getElementById("swapPinConfirm").value.trim();
    if (!newName || !pin) return showToast("Enter incoming staff name and passcode.");

    const res = await SMStore.verifyAndUnlock(null, pin, newName);
    if (!res.ok) return showToast(res.error || "Incorrect passcode.");

    state.currentOperator = newName;
    const baseLog = todayLog || {
      date: today,
      startTime: "10:00",
      endTime: "",
      expectedCash: getExpectedCashBalanceUpTo(today),
      countedCash: 0,
      discrepancy: 0,
      status: "OPEN",
      staffName: newName,
      notes: ""
    };
    const meta = parseDayMeta(baseLog);
    const prevStaff = meta.activeStaff || baseLog.staffName || "Previous";
    meta.handovers.push({
      type: "SWAP",
      from: prevStaff,
      to: newName,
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

    // Save Handover notification alert
    SMStore.db.reminders.unshift({
      id: genId("HANDOVER"),
      title: `Shift Handover: ${prevStaff} → ${newName}`,
      note: `Transferred at ${nowTimeHM()} • Cash Drawer: ${getExpectedCashBalanceUpTo(today).toLocaleString()} EGP`
    });
    SMStore.saveDB();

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
  const redYellowLeads = SMStore.db.crm.filter((l) => {
    if (l.stage !== "ONGOING") return false;
    const hrs = (Date.now() - new Date(l.lastContactedAt || l.createdAt).getTime()) / 3600000;
    return hrs > 24;
  });

  const activeRows = active.map((s) => {
    const calc = calculateSessionPrice(s, new Date());
    const mins = Math.round((Date.now() - new Date(s.checkIn).getTime()) / 60000);
    return `
      <tr>
        <td><strong>${escHtml(s.clientName)}</strong></td>
        <td>${escHtml(s.space)}${s.seatNumber ? " #" + escHtml(s.seatNumber) : ""}</td>
        <td>${formatTimeHM(s.checkIn)} (${Math.floor(mins / 60)}h ${mins % 60}m)</td>
        <td><strong>${calc.spaceTotal} EGP</strong></td>
      </tr>
    `;
  }).join("");

  openModal(fromStaff ? `Shift Briefing — Welcome ${forStaff}` : `Day Briefing (${today})`, `
    ${fromStaff ? `<div class="status-chip chip-green" style="margin-bottom:12px;">Handover from ${escHtml(fromStaff)} → ${escHtml(forStaff)}</div>` : ""}
    <div class="kpi-grid" style="grid-template-columns:repeat(3,1fr); gap:14px; margin-bottom:16px;">
      <div>
        <span class="tiny-label">CASH IN DRAWER</span>
        <div class="kpi-num" style="font-size:26px;">${cashDrawer.toLocaleString()}</div> <span class="kpi-unit">EGP</span>
      </div>
      <div>
        <span class="tiny-label">TODAY IN / OUT</span>
        <div class="kpi-num" style="font-size:26px;">+${inToday.toLocaleString()}</div>
        <div class="muted-text">Out: -${outToday.toLocaleString()} EGP</div>
      </div>
      <div>
        <span class="tiny-label">CLOSED / ACTIVE</span>
        <div class="kpi-num" style="font-size:26px;">${todayClosed.length} / ${active.length}</div>
        <div class="muted-text">${redYellowLeads.length} CRM leads waiting</div>
      </div>
    </div>

    <div class="hairline" style="margin:14px 0;"></div>
    <span class="tiny-label" style="margin-bottom:8px;">WHO IS HERE RIGHT NOW &amp; OWED SO FAR</span>
    ${active.length === 0
      ? `<div class="muted-text" style="padding:10px 0;">No active clients currently checked in.</div>`
      : `<div class="table-wrap"><table class="clean-table">
          <thead><tr><th>Client</th><th>Space</th><th>Since</th><th>Owed</th></tr></thead>
          <tbody>${activeRows}</tbody>
        </table></div>`
    }
    <div style="margin-top:18px; display:flex; justify-content:flex-end;">
      <button class="btn btn-primary" onclick="closeModal()">Got It</button>
    </div>
  `);
}

/* ---------------- Pricing Engine (Exact Rules + 10 PM Overnight Split) ---------------- */
function calcBillableHours(minutes) {
  if (minutes <= 60) return 1;
  const fullHours = Math.floor(minutes / 60);
  const rem = minutes % 60;
  return rem > 15 ? fullHours + 1 : fullHours;
}

function priceSegment(space, hours, isStudent, groupSize) {
  if (space === "COMMON" || space === "UPSTAIRS_STUDY") {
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

/**
 * Splits overnight stays at 22:00 closing boundary:
 * "as soon as it hit closing time we started counting a new day"
 */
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
    segments.push({ label: "Overnight / New Day (After 10 PM)", hours: h2, cost: priceSegment(session.space, h2, session.isStudent, session.groupSize) });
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

/* ---------------- Tab Navigation ---------------- */
function switchTab(tabName) {
  state.activeTab = tabName;
  document.querySelectorAll(".nav-tab").forEach((b) => b.classList.toggle("active", b.dataset.tab === tabName));
  document.querySelectorAll(".tab-panel").forEach((p) => p.classList.toggle("active", p.id === `tab-${tabName}`));

  if (tabName === "live") {
    if (!window.SMMap3D.initialized) {
      window.SMMap3D.init("map3dContainer", {
        onFreeClick: (space, seatNumber) => openCheckInModal(space, seatNumber),
        onOccupiedClick: (session) => openEndSessionModal(session.sessionId)
      });
    }
    setTimeout(() => {
      window.SMMap3D.resize();
      renderLive();
    }, 60);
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

  const liveOwedTotal = activeSessions.reduce((sum, s) => sum + calculateSessionPrice(s, new Date()).spaceTotal, 0);

  const crmLeads = SMStore.db.crm;
  const wonCount = crmLeads.filter((l) => l.stage === "WON").length;
  const winRate = crmLeads.length ? Math.round((wonCount / crmLeads.length) * 100) : 0;

  const playAnim = !state.countupPlayedOnce;
  animateNumber(document.querySelector('[data-countup="ovRevenue"]'), revenue, playAnim);
  animateNumber(document.querySelector('[data-countup="ovCustomers"]'), uniqueCustomers, playAnim);
  animateNumber(document.querySelector('[data-countup="ovNet"]'), drawerNow, playAnim);
  animateNumber(document.querySelector('[data-countup="ovWinRate"]'), winRate, playAnim);
  state.countupPlayedOnce = true;

  document.getElementById("ovRevenueSplit").textContent = `${closedSessions.length} closed tabs • +${liveOwedTotal.toLocaleString()} EGP live`;
  document.getElementById("ovActiveNow").textContent = `${activeSessions.length} checked in now`;
  document.getElementById("ovExpensesNote").textContent = `Period Net: ${(revenue - expenses).toLocaleString()} EGP (Out: ${expenses.toLocaleString()})`;
  document.getElementById("ovCrmNote").textContent = `${wonCount} won / ${crmLeads.length} leads`;
  document.getElementById("ovLiveOwedBanner").textContent = activeSessions.length
    ? `${activeSessions.length} active tabs running (${liveOwedTotal.toLocaleString()} EGP accrued)`
    : "All tabs settled";

  // Funnel Dots on a Line
  const contacted = crmLeads.filter((l) => Number(l.contactCount || 0) > 0).length;
  const ongoing = crmLeads.filter((l) => l.stage === "ONGOING").length;
  const steps = [
    { val: crmLeads.length, lbl: window.currentLang === "ar" ? "عملاء محتملون" : "Leads" },
    { val: contacted, lbl: window.currentLang === "ar" ? "تم التواصل" : "Contacted" },
    { val: ongoing, lbl: window.currentLang === "ar" ? "محادثات جارية" : "Ongoing" },
    { val: wonCount, lbl: window.currentLang === "ar" ? "تم الاتفاق" : "Won" },
    { val: uniqueCustomers, lbl: window.currentLang === "ar" ? "زيارات مسجلة" : "Served" }
  ];
  document.getElementById("overviewFunnel").innerHTML = steps.map((st) => `
    <div class="funnel-step">
      <div class="funnel-dot"></div>
      <div class="funnel-val">${st.val}</div>
      <div class="funnel-lbl">${st.lbl}</div>
    </div>
  `).join("");

  // Revenue by Space + Cafeteria
  const bySpace = {};
  let drinksSum = 0;
  closedSessions.forEach((s) => {
    bySpace[s.space] = (bySpace[s.space] || 0) + Number(s.spaceTotal || 0);
    drinksSum += Number(s.drinksTotal || 0);
  });
  const spaceRows = Object.entries(bySpace).map(([k, v]) => `
    <div class="clean-row">
      <span class="clean-row-main">${escHtml(k)}</span>
      <strong>${v.toLocaleString()} EGP</strong>
    </div>
  `).join("") + `
    <div class="clean-row">
      <span class="clean-row-main">Kitchen / Drinks</span>
      <strong>${drinksSum.toLocaleString()} EGP</strong>
    </div>
  `;
  document.getElementById("ovSpaceBreakdown").innerHTML = spaceRows;

  // Connected Operating Stream (Sessions + Accounting + Shift Handovers)
  const stream = [];
  sessionsInRange.slice(0, 12).forEach((s) => {
    stream.push({
      ts: s.checkOut || s.checkIn,
      title: s.status === "ACTIVE" ? `Checked In: ${s.clientName} (${s.space})` : `Tab Closed: ${s.clientName}`,
      sub: `${formatTimeHM(s.checkIn)}${s.checkOut ? " → " + formatTimeHM(s.checkOut) : ""} • ${s.staffName || ""}`,
      badge: s.status === "ACTIVE" ? `<span class="status-chip chip-green">LIVE</span>` : `<strong>${Number(s.finalTotal || 0).toLocaleString()} EGP</strong>`
    });
  });
  accInRange.filter((t) => !t.linkedRefId).slice(0, 8).forEach((tx) => {
    stream.push({
      ts: tx.timestamp,
      title: `${tx.type === "IN" ? "Money In" : "Money Out"}: ${tx.category}`,
      sub: `${tx.details || tx.method} • ${tx.staffName}`,
      badge: `<span class="status-chip ${tx.type === "IN" ? "chip-green" : "chip-red"}">${tx.type === "IN" ? "+" : "-"}${Number(tx.amount).toLocaleString()} EGP</span>`
    });
  });
  stream.sort((a, b) => String(b.ts).localeCompare(String(a.ts)));

  document.getElementById("ovRecentActivity").innerHTML = stream.length === 0
    ? `<div class="empty-state">No activity recorded in this period yet.</div>`
    : stream.slice(0, 9).map((it) => `
      <div class="clean-row">
        <div>
          <div class="clean-row-main">${escHtml(it.title)}</div>
          <div class="clean-row-sub">${escHtml(it.sub)}</div>
        </div>
        ${it.badge}
      </div>
    `).join("");

  // Operating Day Bar for selected date
  const shiftDate = document.getElementById("shiftDatePicker").value || todayISO();
  const dayLog = SMStore.db.dayLogs.find((d) => d.date === shiftDate);
  const chip = document.getElementById("shiftStatusText");
  const times = document.getElementById("shiftTimesText");
  if (!dayLog) {
    chip.className = "status-chip chip-amber";
    chip.textContent = "Opens 10:00 AM";
    times.textContent = "No staff check-in recorded for this date";
  } else {
    const meta = parseDayMeta(dayLog);
    if (dayLog.status === "OPEN") {
      chip.className = "status-chip chip-green";
      chip.textContent = "Open";
      times.textContent = `10:00 AM (Login ${meta.actualLoginTime || dayLog.startTime}) • In charge: ${meta.activeStaff || dayLog.staffName}`;
    } else {
      chip.className = "status-chip chip-slate";
      chip.textContent = "Closed";
      times.textContent = `${dayLog.startTime} → ${dayLog.endTime} • Counted Cash: ${Number(dayLog.countedCash).toLocaleString()} EGP`;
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
        <button class="btn btn-primary" id="saveEditDayBtn">Save Day Log</button>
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

  openModal(`End Day & Cash Drawer Count (${date})`, `
    ${activeCount > 0 ? `<div class="auth-error" style="margin-bottom:12px;">Note: There are still ${activeCount} active tab(s) open in Live &amp; Activity.</div>` : ""}
    <p class="muted-text">Closing only happens when you manually End Day. Count the physical cash in the drawer; if there is any discrepancy, the system will route you to Accounting to record missing In/Out transactions first.</p>
    <div class="form-grid" style="margin-top:12px;">
      <div>
        <label class="field-label">System Expected Cash</label>
        <div class="kpi-num">${expectedCash.toLocaleString()} EGP</div>
      </div>
      <div>
        <label class="field-label">Closing Time</label>
        <input type="time" id="endDayTime" class="field-input" value="${nowTimeHM()}" />
      </div>
      <div class="form-full">
        <label class="field-label">Actual Cash Counted in Drawer (EGP) *</label>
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
    if (raw === "") return showToast("Please enter the counted cash amount.");
    const counted = Number(raw);
    const diff = counted - expectedCash;

    if (Math.abs(diff) > 0.01) {
      const box = document.getElementById("discrepancyBox");
      box.classList.remove("hidden");
      box.innerHTML = `
        <div style="padding:12px; background:var(--red-soft); border:1px solid var(--red); border-radius:8px; color:var(--red);">
          <strong>Cannot End Day — Cash Discrepancy (${diff > 0 ? "+" : ""}${diff.toFixed(2)} EGP)</strong><br/>
          <span style="font-size:13px;">Counted cash does not match the drawer balance. Record the missing ${diff < 0 ? "Money Out" : "Money In"} in Accounting first.</span>
          <div style="margin-top:10px;">
            <button class="btn btn-danger-soft btn-sm" id="goToAccountingFixBtn">Go to Accounting to Record</button>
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
    showToast(`Day ${date} ended cleanly with 0 discrepancy!`);
  };
}

/* ---------------- Tab 2: Live & Activity + Custom / Missed Visit ---------------- */
function renderLive() {
  const active = SMStore.db.sessions.filter((s) => s.status === "ACTIVE");
  document.getElementById("activeCountBadge").textContent = `${active.length} Active`;
  if (window.SMMap3D.initialized) window.SMMap3D.updateStates(active);

  const listEl = document.getElementById("activeSessionsList");
  if (active.length === 0) {
    listEl.innerHTML = `<div class="empty-state">No clients checked in right now. Click any desk or room on the 3D map.</div>`;
    return;
  }

  listEl.innerHTML = active.map((s) => {
    const liveCalc = calculateSessionPrice(s, new Date());
    const mins = Math.max(0, Math.round((Date.now() - new Date(s.checkIn).getTime()) / 60000));
    const isHi = state.highlightedSessionId === s.sessionId;
    return `
      <div class="active-card ${isHi ? "highlighted" : ""}" onclick="openEndSessionModal('${escHtml(s.sessionId)}')">
        <div style="display:flex; justify-content:space-between; align-items:center;">
          <strong>${escHtml(s.clientName)}</strong>
          <span class="status-chip chip-green">${escHtml(s.space)}${s.seatNumber ? " #" + escHtml(s.seatNumber) : ""}</span>
        </div>
        <div class="muted-text" style="margin-top:4px;">
          ${escHtml(s.clientPhone)} • In ${formatTimeHM(s.checkIn)} (${Math.floor(mins / 60)}h ${mins % 60}m) • Est: <b>${liveCalc.spaceTotal} EGP</b>
          ${s.isStudent ? " • Student" : ""}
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
    html += `<div class="search-item" onclick="openEndSessionModal('${escHtml(s.sessionId)}')">
      <div><strong>${escHtml(s.clientName)}</strong> <span class="muted-text">(${escHtml(s.clientPhone)})</span></div>
      <span class="status-chip chip-green">End Session →</span>
    </div>`;
  });
  clientMatches.forEach((c) => {
    if (activeMatches.some((a) => a.clientId === c.clientId)) return;
    html += `<div class="search-item" onclick="openCheckInModal('COMMON', null, '${escHtml(c.clientId)}')">
      <div><strong>${escHtml(c.name)}</strong> <span class="muted-text">(${escHtml(c.phone)})</span></div>
      <span class="status-chip chip-slate">Check In</span>
    </div>`;
  });

  box.innerHTML = html || `<div class="search-item"><span class="muted-text">No match — click + New Check-In</span></div>`;
  box.classList.remove("hidden");
}

function openCheckInModal(defaultSpace = "COMMON", defaultSeat = null, prefillClientId = null) {
  document.getElementById("liveSearchResults").classList.add("hidden");
  const activeAuditorium = SMStore.db.sessions.find((s) => s.status === "ACTIVE" && s.space === "AUDITORIUM");
  if (defaultSpace === "COMMON" && activeAuditorium) {
    showToast("Common Area is blocked by an active Auditorium booking.");
    defaultSpace = "UPSTAIRS_STUDY";
  }

  const preClient = prefillClientId ? SMStore.db.clients.find((c) => c.clientId === prefillClientId) : null;

  openModal(window.currentLang === "ar" ? "تسجيل دخول عميل" : "Client Check-In", `
    <div id="referralArrivalAlert" class="hidden" style="padding:12px; background:var(--green-soft); border:1px solid var(--green); border-radius:8px; color:var(--green); margin-bottom:14px;">
      <strong>REFERRAL OFFER AVAILABLE!</strong> Tell this client right now they get their choice of a <strong>Free 1 Hour OR Free Drink</strong> on this visit!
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
          <option value="UPSTAIRS_STUDY" ${defaultSpace === "UPSTAIRS_STUDY" ? "selected" : ""}>Upstairs Empty Office Study</option>
          <option value="MEETING_ROOM" ${defaultSpace === "MEETING_ROOM" ? "selected" : ""}>Meeting Room (100 / 200 hr)</option>
          <option value="CLASSROOM" ${defaultSpace === "CLASSROOM" ? "selected" : ""}>Classroom (100 / 200 hr)</option>
          <option value="AUDITORIUM" ${defaultSpace === "AUDITORIUM" ? "selected" : ""}>Auditorium Full Common (300/hr)</option>
        </select>
      </div>
      <div id="ciSeatWrap">
        <label class="field-label">Seat # (1–24)</label>
        <input type="number" id="ciSeat" class="field-input" min="1" max="24" value="${defaultSeat || 1}" />
      </div>
      <div id="ciGroupWrap" class="hidden">
        <label class="field-label">Group Size (People)</label>
        <input type="number" id="ciGroup" class="field-input" min="1" value="2" />
      </div>
      <div class="form-full" style="display:flex; align-items:center; gap:10px;">
        <input type="checkbox" id="ciStudent" ${preClient?.isStudent ? "checked" : ""} />
        <label for="ciStudent" style="font-weight:700;">Student Rate (30 EGP/hr, 100 EGP Full Day)</label>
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
    SMStore.upsert("SESSIONS", "sessions", "sessionId", {
      sessionId: genId("SES"),
      date: todayISO(),
      clientId: client.clientId,
      clientName: name,
      clientPhone: phone,
      space,
      seatNumber: space === "COMMON" ? Number(document.getElementById("ciSeat").value || 1) : "",
      groupSize: Number(document.getElementById("ciGroup").value || 1),
      isStudent: stuChk.checked || Boolean(client.isStudent),
      checkIn: new Date().toISOString(),
      checkOut: "",
      closingSplitApplied: false,
      billableHours: 0,
      spaceTotal: 0,
      drinksJson: "[]",
      drinksTotal: 0,
      referralRewardApplied: "",
      discountAmount: 0,
      discountReason: "",
      finalTotal: 0,
      paymentMethod: "UNPAID",
      staffName: staff,
      status: "ACTIVE"
    });
    closeModal();
    renderAll();
    showToast(`${name} checked into ${space}.`);
  };
}

/**
 * Custom / Missed Visit Modal (Forgot to check client in, or backdating a live arrival)
 */
function openCustomSessionModal() {
  openModal("Custom / Missed Visit Entry", `
    <p class="muted-text" style="margin-top:0;">Log a client who already came &amp; left (forgot to record earlier) or backdate a check-in time for someone still here.</p>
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
        <label class="field-label">Entry Mode *</label>
        <select id="csMode" class="field-input">
          <option value="CLOSED">Already Left (Log Completed Visit)</option>
          <option value="ACTIVE">Still Here (Backdate Check-In)</option>
        </select>
      </div>
      <div>
        <label class="field-label">Space *</label>
        <select id="csSpace" class="field-input">
          <option value="COMMON">Common Area (35/hr, 120 Day)</option>
          <option value="UPSTAIRS_STUDY">Upstairs Study</option>
          <option value="MEETING_ROOM">Meeting Room (100/200 hr)</option>
          <option value="CLASSROOM">Classroom (100/200 hr)</option>
          <option value="AUDITORIUM">Auditorium (300/hr)</option>
        </select>
      </div>
      <div>
        <label class="field-label">Visit Date *</label>
        <input type="date" id="csDate" class="field-input" value="${todayISO()}" />
      </div>
      <div>
        <label class="field-label">Check-In Time *</label>
        <input type="time" id="csIn" class="field-input" value="14:00" />
      </div>
      <div id="csOutWrap">
        <label class="field-label">Check-Out Time *</label>
        <input type="time" id="csOut" class="field-input" value="16:00" />
      </div>
      <div>
        <label class="field-label">Seat # / Group Size</label>
        <input type="number" id="csMetaNum" class="field-input" min="1" value="1" />
      </div>
      <div class="form-full" style="display:flex; gap:10px; align-items:center;">
        <input type="checkbox" id="csStudent" />
        <label for="csStudent" style="font-weight:700;">Student Rate</label>
      </div>

      <div id="csClosedExtras" class="form-full" style="border-top:1px solid var(--pale-sand); padding-top:12px;">
        <label class="field-label">Drinks (if any)</label>
        <div class="drinks-grid" style="margin-bottom:12px;">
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
        <div id="csFirstVisitSource" class="hidden" style="margin-bottom:12px;">
          <label class="field-label">How did they find out about us? (First Visit Only) *</label>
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
            <label class="field-label">Calculated + Final Total (EGP)</label>
            <input type="number" id="csTotal" class="field-input" value="70" />
            <div id="csCalcHint" class="muted-text" style="margin-top:3px;"></div>
          </div>
          <div>
            <label class="field-label">Payment Method *</label>
            <select id="csMethod" class="field-input">
              <option value="CASH">Cash</option>
              <option value="INSTAPAY">InstaPay</option>
              <option value="VODAFONE_CASH">Vodafone Cash</option>
            </select>
          </div>
          <div id="csDiscReasonWrap" class="form-full hidden">
            <label class="field-label">Discount Reason *</label>
            <input type="text" id="csDiscReason" class="field-input" placeholder="e.g. Student discount, Agreed adjustment..." />
          </div>
        </div>
      </div>

      <div class="form-full">
        <button class="btn btn-primary btn-full" id="saveCustomSessionBtn">Save Custom Session</button>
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
    if (!phone || !name) return showToast("Phone and Client Name are required.");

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
        client = {
          clientId: phone, name, phone, isStudent, source: "", sourceDetails: "",
          referrerPhone: "", referrerName: "", referralRewardStatus: "NONE", referralRewardType: "",
          visitsCount: 0, accountManager: staff, createdAt: new Date().toISOString(), notes: ""
        };
        SMStore.upsert("CLIENTS", "clients", "clientId", client);
      }
      SMStore.upsert("SESSIONS", "sessions", "sessionId", {
        sessionId: genId("SES"), date, clientId: phone, clientName: name, clientPhone: phone,
        space, seatNumber: space === "COMMON" ? metaNum : "", groupSize: metaNum,
        isStudent: isStudent || Boolean(client.isStudent), checkIn: startDt.toISOString(), checkOut: "",
        closingSplitApplied: false, billableHours: 0, spaceTotal: 0, drinksJson: "[]", drinksTotal: 0,
        referralRewardApplied: "", discountAmount: 0, discountReason: "", finalTotal: 0,
        paymentMethod: "UNPAID", staffName: staff, status: "ACTIVE"
      });
      closeModal();
      renderAll();
      return showToast(`Backdated check-in opened for ${name} from ${inT}.`);
    }

    // Completed Missed Visit
    let src = client?.source || "";
    if (isFirst) {
      src = document.getElementById("csSource").value;
      if (!src) return showToast("Select how this first-time client found us.");
    }

    const finalTotal = Number(document.getElementById("csTotal").value || 0);
    const discAmt = Math.max(0, csComputedTotal - finalTotal);
    const discReason = document.getElementById("csDiscReason").value.trim();
    if (discAmt > 0 && !discReason) return showToast("Please provide a discount reason.");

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
      category: `Custom Session (${space})`, amount: finalTotal, method,
      details: `${name} (${inT}–${outT}) • ${calc.totalHours}h`, linkedClientId: phone, linkedRefId: sesId, staffName: staff
    });

    closeModal();
    renderAll();
    showToast(`Recorded missed visit: ${finalTotal} EGP (${method}).`);
  };
}

function openEndSessionModal(sessionId) {
  document.getElementById("liveSearchResults").classList.add("hidden");
  const session = SMStore.db.sessions.find((s) => s.sessionId === sessionId);
  if (!session) return;
  const client = SMStore.db.clients.find((c) => c.clientId === session.clientId) || {};

  // STRICT RULE: Only ask "How did they find out about us?" on the client's FIRST visit
  const isFirstVisit = Number(client.visitsCount || 0) === 0 && !String(client.source || "").trim();
  const hasReferralReward = client.referralRewardStatus === "PENDING_NEXT_VISIT";

  const drinkCounts = {};
  DRINK_MENU.forEach((d) => { drinkCounts[d.id] = 0; });
  const calc = calculateSessionPrice(session, new Date());

  openModal(`Close Tab — ${session.clientName}`, `
    <div>
      <label class="field-label">1. Did they have anything from the Kitchen?</label>
      <div class="drinks-grid" style="margin-bottom:14px;">
        ${DRINK_MENU.map((d) => `
          <div class="drink-row">
            <div><strong>${d.nameAr}</strong> <span class="muted-text">(${d.price} EGP)</span></div>
            <div class="stepper">
              <button type="button" class="step-btn" onclick="adjDrink('${d.id}', -1)">-</button>
              <span id="dq-${d.id}">0</span>
              <button type="button" class="step-btn" onclick="adjDrink('${d.id}', 1)">+</button>
            </div>
          </div>
        `).join("")}
      </div>

      ${isFirstVisit ? `
        <div class="form-grid" style="margin-bottom:14px; padding-top:10px; border-top:1px solid var(--pale-sand);">
          <div class="form-full">
            <label class="field-label">2. How did they find out about us? (First Visit Only) *</label>
            <select id="esSource" class="field-input">
              <option value="">Select source...</option>
              <option value="Social Media">Social Media (Facebook / Instagram)</option>
              <option value="Referral">Referral (From a friend)</option>
              <option value="Google Maps">Google Maps</option>
              <option value="Walk-in">Walk-in</option>
              <option value="Other">Other</option>
            </select>
          </div>
          <div id="esOtherWrap" class="form-full hidden">
            <label class="field-label">Specify Other Source *</label>
            <input type="text" id="esOtherText" class="field-input" placeholder="e.g. University poster, Telegram..." />
          </div>
          <div id="esRefWrap" class="form-full hidden">
            <label class="field-label">Referrer Name or Phone (Optional)</label>
            <input type="text" id="esReferrer" class="field-input" placeholder="Optional..." />
          </div>
        </div>
      ` : ""}

      <div style="padding:12px; background:var(--ivory); border:1px solid var(--greige); border-radius:8px; margin-bottom:14px;">
        <div><strong>Time:</strong> ${calc.totalHours} billable hr(s) → <b>${calc.spaceTotal} EGP</b>
          ${calc.closingSplitApplied ? `<span class="status-chip chip-amber">10 PM New-Day Split Applied</span>` : ""}
        </div>
        <div id="esDrinksLine"><strong>Drinks:</strong> 0 EGP</div>
        ${hasReferralReward ? `
          <div style="margin-top:8px;">
            <label class="field-label" style="color:var(--green);">Apply Referral Gift:</label>
            <select id="esReferralChoice" class="field-input">
              <option value="NONE">Save for later</option>
              <option value="FREE_HOUR">Free 1 Hour (-${session.isStudent ? 30 : 35} EGP)</option>
              <option value="FREE_DRINK">Free Drink (Deducts 1 Drink)</option>
            </select>
          </div>
        ` : ""}
      </div>

      <div class="form-grid" style="margin-bottom:14px;">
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
            <option value="Other">Other (write below)</option>
          </select>
          <input type="text" id="esDiscCustom" class="field-input" placeholder="Explain discount if Other..." />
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
      if (!source) return showToast("Please select how this first-time client found us.");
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
      if (!discountReason) return showToast("Please provide a discount reason.");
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
      clientId: session.clientId,
      name: session.clientName,
      phone: session.clientPhone,
      source,
      sourceDetails,
      visitsCount: Number(client.visitsCount || 0) + 1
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
      details: `${session.clientName} • ${calc.totalHours}h + ${drinksTotal} EGP drinks`,
      linkedClientId: session.clientId, linkedRefId: session.sessionId, staffName: staff
    });

    closeModal();
    renderAll();

    if (showReferralClosePrompt) {
      openModal("Tell Client About Referral Reward", `
        <p style="font-size:15px; line-height:1.6;">
          Please let <strong>${escHtml(session.clientName)}</strong> know before they leave:<br/><br/>
          Because they came via a referral, on their <strong>next visit</strong> they get their choice of a <strong>Free 1 Hour OR Free Drink</strong> — and the person who referred them gets one too!
        </p>
        <button class="btn btn-primary" onclick="closeModal()">Got it</button>
      `);
    } else {
      showToast(`Tab closed: ${finalTotal} EGP (${method}).`);
    }
  };
}

/* ---------------- Tab 3: Sales / CRM + Virtual Office Contracts ---------------- */
function getLeadColorClass(lead) {
  if (lead.stage !== "ONGOING") return "";
  const last = new Date(lead.lastContactedAt || lead.createdAt);
  const hrs = (Date.now() - last.getTime()) / 3600000;
  if (hrs > 48) return "stage-red";
  if (hrs > 24) return "stage-yellow";
  return "stage-green";
}

function renderCRM() {
  const isContracts = state.crmStage === "CONTRACTS";
  document.getElementById("crmContentArea").classList.toggle("hidden", isContracts);
  document.getElementById("crmContractsArea").classList.toggle("hidden", !isContracts);

  if (isContracts) {
    const list = SMStore.db.contracts;
    document.getElementById("crmContractsArea").innerHTML = list.length === 0
      ? `<div class="empty-state">No Virtual Office contracts generated yet.</div>`
      : list.map((c, idx) => `
          <div class="clean-row">
            <div>
              <div class="clean-row-main">${escHtml(c.tradeName)} — ${escHtml(c.repName)} (Office #${escHtml(c.officeNumber)})</div>
              <div class="clean-row-sub">${escHtml(c.startDate)} → ${escHtml(c.endDate)} • ${escHtml(c.annualRent)} EGP</div>
            </div>
            <button class="btn btn-outline btn-sm" onclick="downloadSavedContract(${idx})">Download PDF</button>
          </div>
        `).join("");
    return;
  }

  const q = document.getElementById("crmSearchInput").value.trim();
  const leads = SMStore.db.crm.filter((l) => l.stage === state.crmStage && (!q || fuzzyMatch(q, l.name) || String(l.phone).includes(q)));

  document.getElementById("crmListPane").innerHTML = leads.length === 0
    ? `<div class="empty-state">No leads in ${escHtml(state.crmStage)}</div>`
    : leads.map((l) => `
      <div class="crm-lead-item ${getLeadColorClass(l)} ${state.selectedLeadId === l.leadId ? "active" : ""}" onclick="selectLead('${escHtml(l.leadId)}')">
        <div style="display:flex; justify-content:space-between;">
          <strong>${escHtml(l.name)}</strong>
          <span class="muted-text">${l.contactCount || 0} touch(es)</span>
        </div>
        <div class="muted-text">${escHtml(l.phone || l.leadId)} • ${escHtml(l.serviceInquired)}</div>
      </div>
    `).join("");

  const activeLead = SMStore.db.crm.find((l) => l.leadId === state.selectedLeadId);
  const det = document.getElementById("crmDetailPane");
  if (!activeLead) {
    det.innerHTML = `<div class="empty-state">${t("selectLeadHint")}</div>`;
    return;
  }

  const canChooseNoResponse = Number(activeLead.contactCount || 0) >= 3;
  det.innerHTML = `
    <div style="display:flex; justify-content:space-between; align-items:flex-start; flex-wrap:wrap; gap:10px;">
      <div>
        <span class="tiny-label">${escHtml(activeLead.source)} • ${escHtml(activeLead.serviceInquired)}</span>
        <h2 style="margin:4px 0;">${escHtml(activeLead.name)}</h2>
        <div class="muted-text">Account Manager: <strong>${escHtml(activeLead.accountManager)}</strong> • Contacts: <strong>${activeLead.contactCount || 0}</strong></div>
      </div>
      <span class="status-chip chip-slate">${escHtml(activeLead.stage)}</span>
    </div>

    <div class="phone-hero-card">${escHtml(activeLead.phone || "No phone yet (" + activeLead.leadId + ")")}</div>

    <div style="display:flex; gap:8px; flex-wrap:wrap; margin:14px 0;">
      <button class="btn btn-primary btn-sm" onclick="logFollowUp('${escHtml(activeLead.leadId)}', 'WhatsApp')">+ Log WhatsApp</button>
      <button class="btn btn-primary btn-sm" onclick="logFollowUp('${escHtml(activeLead.leadId)}', 'Call')">+ Log Call</button>
      <button class="btn btn-outline btn-sm" onclick="logFollowUp('${escHtml(activeLead.leadId)}', 'In-person')">+ Log Tour/Visit</button>
      <button class="btn btn-outline btn-sm" onclick="openEditLeadPhone('${escHtml(activeLead.leadId)}')">Add/Edit Phone</button>
    </div>

    <div class="hairline"></div>

    <div style="display:flex; gap:10px; flex-wrap:wrap;">
      <button class="btn btn-success-soft" onclick="markLeadWon('${escHtml(activeLead.leadId)}')">Deal Won</button>
      <button class="btn btn-danger-soft" onclick="openMarkLostModal('${escHtml(activeLead.leadId)}')">Mark Lost (${canChooseNoResponse ? "3+ reached" : "Need 3 touches for No Response"})</button>
      ${activeLead.serviceInquired === "Virtual Office" ? `<button class="btn btn-outline" onclick="openVirtualOfficeModal('${escHtml(activeLead.leadId)}')">Generate Contract PDF</button>` : ""}
    </div>
  `;
}

window.downloadSavedContract = (idx) => {
  const c = SMStore.db.contracts[idx];
  if (c) SMContractPDF.downloadPdf(c);
};

window.selectLead = (id) => { state.selectedLeadId = id; renderCRM(); };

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
  showToast(`Marked ${lead.name} as WON!`);
};

window.openEditLeadPhone = (leadId) => {
  const lead = SMStore.db.crm.find((l) => l.leadId === leadId);
  openModal("Add / Update Phone", `
    <label class="field-label">Phone Number</label>
    <input type="tel" id="updLeadPhone" class="field-input" value="${escHtml(lead.phone || "")}" placeholder="010..." />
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
    <select id="lostReasonSel" class="field-input" style="margin-bottom:12px;">
      <option value="">Select reason...</option>
      <option value="NO_RESPONSE" ${!canNoResp ? "disabled" : ""}>No response ${!canNoResp ? "(Locked: requires 3+ contacts)" : ""}</option>
      <option value="NOT_GOOD_FIT">Not a good fit (Must explain what they needed)</option>
      <option value="OTHER">Other (Must write reason)</option>
    </select>
    <label class="field-label">Details / Explanation *</label>
    <textarea id="lostDetailsInp" class="field-input" rows="3" placeholder="Explain what they needed or why lost..."></textarea>
    <button class="btn btn-danger-soft" style="margin-top:12px;" id="confirmLostBtn">Confirm Lost</button>
  `);
  document.getElementById("confirmLostBtn").onclick = () => {
    const reason = document.getElementById("lostReasonSel").value;
    const details = document.getElementById("lostDetailsInp").value.trim();
    if (!reason) return showToast("Select a lost reason.");
    if ((reason === "NOT_GOOD_FIT" || reason === "OTHER") && details.length < 3) {
      return showToast("Please write details explaining why (mandatory).");
    }
    SMStore.upsert("CRM", "crm", "leadId", { ...lead, stage: "LOST", lostReason: reason, lostDetails: details });
    closeModal();
    renderAll();
  };
};

function openNewLeadModal() {
  openModal("New CRM Prospect / Lead", `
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
        <label class="field-label">First Contact Source *</label>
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
        <label class="field-label">Service Inquired *</label>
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
        <label class="field-label">Account Manager / Point of Contact *</label>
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
    if (!name || !mgr) return showToast("Name and Account Manager are required.");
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

  openModal("Virtual Office Contract (شركة فكر PDF)", `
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
        <input type="text" id="voTrade" class="field-input" placeholder="e.g. تكنولوجي للتوريدات" />
      </div>
      <div>
        <label class="field-label">Activity (النشاط التجاري) *</label>
        <input type="text" id="voActivity" class="field-input" placeholder="e.g. التوريدات العمومية" />
      </div>
      <div>
        <label class="field-label">Client Rep Name (يمثلها السيد/) *</label>
        <input type="text" id="voRep" class="field-input" value="${escHtml(lead?.name || "")}" />
      </div>
      <div>
        <label class="field-label">National ID / Passport *</label>
        <input type="text" id="voId" class="field-input" placeholder="14-digit ID or Passport" />
      </div>
      <div>
        <label class="field-label">Office #</label>
        <input type="text" id="voOffice" class="field-input" value="2" />
      </div>
      <div>
        <label class="field-label">Annual Rent (EGP)</label>
        <input type="number" id="voRent" class="field-input" value="3500" />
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
        <label class="field-label">Services Fee (EGP)</label>
        <input type="number" id="voServices" class="field-input" value="0" />
      </div>
      <div>
        <label class="field-label">Security Deposit (EGP)</label>
        <input type="number" id="voDeposit" class="field-input" value="0" />
      </div>
      <div class="form-full">
        <button class="btn btn-primary btn-full" id="generateVoPdfBtn">Save &amp; Download Ready PDF</button>
      </div>
    </div>
  `);

  document.getElementById("generateVoPdfBtn").onclick = async () => {
    const rec = {
      contractId: genId("VO"), createdAt: new Date().toISOString(),
      dayNameAr: document.getElementById("voDay").value,
      contractDate: document.getElementById("voDate").value,
      startDate: document.getElementById("voStart").value,
      endDate: document.getElementById("voEnd").value,
      officeNumber: document.getElementById("voOffice").value,
      tradeName: document.getElementById("voTrade").value.trim(),
      commercialActivity: document.getElementById("voActivity").value.trim(),
      repName: document.getElementById("voRep").value.trim(),
      nationalIdOrPassport: document.getElementById("voId").value.trim(),
      annualRent: document.getElementById("voRent").value,
      servicesFee: document.getElementById("voServices").value,
      securityDeposit: document.getElementById("voDeposit").value,
      staffName: getActiveStaffInCharge(),
      linkedLeadId
    };
    if (!rec.tradeName || !rec.repName || !rec.nationalIdOrPassport) {
      return showToast("Trade Name, Representative Name, and ID/Passport are required.");
    }
    SMStore.upsert("CONTRACTS", "contracts", "contractId", rec);
    closeModal();
    await SMContractPDF.downloadPdf(rec);
    renderCRM();
    showToast("Contract PDF downloaded & saved!");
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
    ? `<div class="empty-state">No upcoming reservations.</div>`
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
          <option value="AUDITORIUM">Auditorium Full Common (300/hr, 50% Deposit)</option>
        </select>
      </div>
      <div>
        <label class="field-label">Date *</label>
        <input type="date" id="bkDate" class="field-input" value="${escHtml(prefillDate)}" />
      </div>
      <div>
        <label class="field-label">Start Time *</label>
        <input type="time" id="bkStart" class="field-input" value="14:00" />
      </div>
      <div>
        <label class="field-label">End Time *</label>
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
          <option value="PAID">Deposit Received &amp; Confirmed by Employee</option>
        </select>
      </div>
      <div id="bkDepositWrap" class="form-grid form-full hidden" style="padding:12px; background:var(--ivory); border-radius:8px;">
        <div>
          <label class="field-label">Deposit Amount (EGP) *</label>
          <input type="number" id="bkDepositAmt" class="field-input" value="100" />
        </div>
        <div>
          <label class="field-label">Deposit Method *</label>
          <select id="bkDepositMethod" class="field-input">
            <option value="CASH">Cash</option>
            <option value="INSTAPAY">InstaPay</option>
            <option value="VODAFONE_CASH">Vodafone Cash</option>
          </select>
        </div>
        <div class="form-full" style="display:flex; gap:8px; align-items:center;">
          <input type="checkbox" id="bkDepositConfirm" />
          <label for="bkDepositConfirm" style="font-weight:700;">I confirm the deposit money was physically/digitally received</label>
        </div>
      </div>
      <div class="form-full">
        <label class="field-label">Notes</label>
        <input type="text" id="bkNotes" class="field-input" placeholder="TV screen, boards, chairs..." />
      </div>
      <div class="form-full">
        <button class="btn btn-primary btn-full" id="saveBookingBtn">Save Reservation &amp; Sync Calendar</button>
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
    if (!clientName || !clientPhone) return showToast("Client name and phone are required.");

    const hasDep = document.getElementById("bkDepositStatus").value === "PAID";
    let depositPaid = 0;
    let depositMethod = "";
    if (hasDep) {
      if (!document.getElementById("bkDepositConfirm").checked) {
        return showToast("Employee confirmation checkbox is required before logging deposit.");
      }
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
        details: `Deposit for ${booking.space} (${booking.date}) - ${clientName}`,
        linkedClientId: clientPhone, linkedRefId: booking.bookingId, staffName: staff
      });
    }

    closeModal();
    renderAll();
    showToast("Reservation saved & synced to Google Calendar.");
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
        <label class="field-label">${type === "IN" ? "Source / Reason *" : "Category (Reason for Withdrawal) *"}</label>
        <select id="txCat" class="field-input">${cats}</select>
      </div>
      <div class="form-full">
        <label class="field-label">More Details (Optional — Mandatory if Other / أخرى)</label>
        <textarea id="txDetails" class="field-input" rows="2" placeholder="Details..."></textarea>
      </div>
      <div>
        <label class="field-label">Link Customer Phone (Optional)</label>
        <input type="tel" id="txClientPhone" class="field-input" placeholder="010..." />
      </div>
      <div>
        <label class="field-label">Carried Out By (In Charge) *</label>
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
    if ((category === "أخرى" || category === "Other") && !details) {
      return showToast("Details box is mandatory when 'Other / أخرى' is selected.");
    }
    if (!staff) return showToast("Please enter who carried out this transaction.");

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
    showToast(`${type} recorded: ${amount} EGP.`);
  };
}

/* ---------------- Notifications & 8-Hour Reservation Reminders ---------------- */
function renderNotifications() {
  const today = todayISO();
  const upcoming = SMStore.db.calendar.filter((b) => b.status !== "CANCELLED" && b.date >= today);
  const custom = SMStore.db.reminders || [];

  const items = [];
  upcoming.forEach((b) => {
    items.push({
      title: `Upcoming ${b.space}: ${b.clientName}`,
      sub: `${b.date} at ${b.startTime} (${b.clientPhone}) — Verify to prevent double-booking`
    });
  });
  custom.forEach((r) => items.push({ title: r.title, sub: r.note || "" }));

  const countEl = document.getElementById("notifCount");
  countEl.textContent = items.length;
  countEl.classList.toggle("hidden", items.length === 0);

  document.getElementById("notifList").innerHTML = items.length === 0
    ? `<div class="muted-text">No pending reminders.</div>`
    : items.map((it) => `<div class="notif-item"><strong>${escHtml(it.title)}</strong><div class="muted-text">${escHtml(it.sub)}</div></div>`).join("");

  const lastAlert = Number(localStorage.getItem("sm_last_8hr_alert") || 0);
  if (upcoming.length > 0 && Date.now() - lastAlert > 8 * 60 * 60 * 1000) {
    localStorage.setItem("sm_last_8hr_alert", String(Date.now()));
    showToast(`Reminder: ${upcoming.length} upcoming reservation(s) in Calendar.`);
  }
}

function openAddReminderModal() {
  openModal("Add Staff Reminder", `
    <label class="field-label">Who / What to follow up *</label>
    <input type="text" id="remTitle" class="field-input" placeholder="e.g. Contact Ahmed about Meeting Room" />
    <label class="field-label" style="margin-top:10px;">Note</label>
    <input type="text" id="remNote" class="field-input" placeholder="Optional details..." />
    <button class="btn btn-primary" style="margin-top:14px;" id="saveRemBtn">Save Reminder</button>
  `);
  document.getElementById("saveRemBtn").onclick = () => {
    const title = document.getElementById("remTitle").value.trim();
    if (!title) return;
    SMStore.db.reminders.unshift({ id: genId("REM"), title, note: document.getElementById("remNote").value.trim() });
    SMStore.saveDB();
    closeModal();
    renderNotifications();
  };
}

function openQuickJumpModal() {
  openModal("Quick Jump (Ctrl + K)", `
    <div style="display:flex; gap:8px; flex-wrap:wrap; margin-bottom:14px;">
      <button class="btn btn-outline btn-sm" onclick="closeModal();switchTab('overview')">Overview</button>
      <button class="btn btn-outline btn-sm" onclick="closeModal();switchTab('live')">Live &amp; Activity</button>
      <button class="btn btn-outline btn-sm" onclick="closeModal();switchTab('crm')">Sales / CRM</button>
      <button class="btn btn-outline btn-sm" onclick="closeModal();switchTab('calendar')">Calendar</button>
      <button class="btn btn-outline btn-sm" onclick="closeModal();switchTab('accounting')">Accounting</button>
    </div>
    <div style="display:flex; gap:8px; flex-wrap:wrap;">
      <button class="btn btn-primary btn-sm" onclick="closeModal();switchTab('live');openCheckInModal()">+ Quick Check-In</button>
      <button class="btn btn-outline btn-sm" onclick="closeModal();openHandoverBriefingModal()">Shift Briefing</button>
    </div>
  `);
}

function lockApp() {
  SMStore.lockWorkspace();
  if (state.syncTimer) clearInterval(state.syncTimer);
  document.getElementById("appShell").classList.add("hidden");
  document.getElementById("authPinInput").value = "";
  document.getElementById("authGate").classList.remove("hidden");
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

/* ---------------- Auth Gate & Boot Sequence ---------------- */
async function enterWorkspace(staffName) {
  state.currentOperator = staffName;
  document.getElementById("authGate").classList.add("hidden");
  document.getElementById("appShell").classList.remove("hidden");

  await SMStore.pullAll();
  ensureTodayOpenDay(staffName);
  renderAll();

  if (state.syncTimer) clearInterval(state.syncTimer);
  const intervalMs = (window.SM_CONFIG && window.SM_CONFIG.SYNC_INTERVAL_MS) || 18000;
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
    await enterWorkspace(res.staff);
  });

  // Navigation & Topbar
  document.querySelectorAll(".nav-tab").forEach((b) => b.addEventListener("click", () => switchTab(b.dataset.tab)));
  document.getElementById("staffSwapBtn").onclick = openShiftSwapModal;
  document.getElementById("ovHandoverBtn").onclick = openShiftSwapModal;
  document.getElementById("briefingBtn").onclick = () => openHandoverBriefingModal();
  document.getElementById("lockAppBtn").onclick = lockApp;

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

  // Utilities & Shortcuts
  document.getElementById("modalCloseBtn").onclick = closeModal;
  document.getElementById("modalBackdrop").addEventListener("click", (e) => {
    if (e.target.id === "modalBackdrop") closeModal();
  });
  document.getElementById("syncBtn").onclick = () => SMStore.pullAll(() => { renderAll(); showToast("Synced with Google Sheets."); });
  document.getElementById("langToggleBtn").onclick = () => {
    applyLanguage(window.currentLang === "en" ? "ar" : "en");
    renderAll();
  };
  document.getElementById("notifBtn").onclick = () => document.getElementById("notifDropdown").classList.toggle("hidden");
  document.getElementById("addReminderBtn").onclick = openAddReminderModal;
  document.getElementById("quickJumpBtn").onclick = openQuickJumpModal;

  document.addEventListener("keydown", (e) => {
    if (SMStore.isUnlocked && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      openQuickJumpModal();
    }
  });
});
