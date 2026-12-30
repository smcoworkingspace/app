/**
 * S&M Coworking Space — Bilingual Dictionary (EN / AR) & Smart Fuzzy Normalizers
 */
const I18N = {
  en: {
    brandSub: "COWORKING SPACE • MOKATTAM",
    authTitle: "Operations Access",
    authDesc: "Operating day opens at 10:00 AM. Enter your name and workspace passcode to unlock and sync.",
    backendUrlLabel: "APPS SCRIPT WEB APP URL (/exec)",
    staffNameLabel: "STAFF NAME (IN CHARGE)",
    pinLabel: "WORKSPACE PASSCODE",
    unlockBtn: "Unlock & Sync Workspace",
    changeBackendUrl: "Configure Backend URL",
    inChargeLabel: "IN CHARGE",
    tabOverview: "Overview",
    tabLive: "Live & Activity",
    tabCrm: "Sales / CRM",
    tabCalendar: "Calendar",
    tabAccounting: "Accounting",
    notificationsTitle: "REMINDERS & ALERTS",
    addReminder: "+ Add Reminder",
    overviewTitle: "Overview",
    overviewSub: "Live pulse across rooms, cash drawer, customer funnel, and shift handovers.",
    periodToday: "Today",
    periodYesterday: "Yesterday",
    periodWeek: "This Week",
    periodMonth: "This Month",
    periodCustom: "Custom",
    shiftStatusLabel: "OPERATING DAY (OPENS 10:00 AM)",
    swapShiftBtn: "Swap Shift",
    editDayBtn: "Edit Day Log",
    endDayBtn: "End Day & Count Drawer",
    kpiRevenue: "TOTAL REVENUE",
    kpiCustomers: "CUSTOMERS SERVED",
    kpiNetCash: "DRAWER CASH & NET",
    kpiConversion: "CRM WIN RATE",
    funnelTitle: "HOW FAR A LEAD TRAVELS",
    spaceBreakdownLabel: "REVENUE BY SPACE & CAFETERIA",
    recentActivityLabel: "TODAY'S STREAM & SHIFT LOGS",
    liveTitle: "Live & Activity",
    liveSub: "Explore the interactive 3D space, check clients in, log missed visits, and close tabs.",
    liveSearchPlaceholder: "Search phone, last 4 digits, or name...",
    customSessionBtn: "+ Custom / Missed Visit",
    newClientCheckIn: "+ New Check-In",
    legendFree: "Free",
    legendBusy: "Occupied",
    legendAuditorium: "Auditorium",
    viewAll: "Full View",
    spaceCommon: "Common (24)",
    spaceUpstairs: "Upstairs",
    spaceMeeting: "Meeting",
    spaceClassroom: "Classroom",
    spaceAuditorium: "Auditorium",
    mapHint: "Drag to orbit • Scroll to zoom • Click any seat, room, or upstairs loft to check in or close a tab",
    activeSessionsLabel: "ACTIVE TABS NOW",
    crmTitle: "Sales & CRM",
    crmSub: "Track prospects, follow-up stages, won/lost reasons, and Virtual Office PDF contracts.",
    virtualOfficeBtn: "Virtual Office Contract",
    newLeadBtn: "+ New Lead",
    stageOngoing: "Ongoing Convos",
    stageWon: "Won Clients",
    stageLost: "Lost Clients",
    stageContracts: "Virtual Office Contracts",
    crmSearchPlaceholder: "Filter leads...",
    selectLeadHint: "Select a lead on the left to log follow-ups, call/WhatsApp, or update stage.",
    calendarTitle: "Calendar & Bookings",
    calendarSub: "Pre-book Meeting Room, Classroom, or Auditorium synced directly with Google Calendar.",
    newBookingBtn: "+ New Reservation",
    upcomingBookingsLabel: "UPCOMING RESERVATIONS",
    accountingTitle: "Accounting & Drawer",
    accountingSub: "Live balances across Cash Drawer, InstaPay, and Vodafone Cash plus all In & Out logs.",
    newTxInBtn: "+ Money In",
    newTxOutBtn: "- Money Out",
    balCash: "CASH DRAWER",
    balInstapay: "INSTAPAY",
    balVodafone: "VODAFONE CASH",
    balTotal: "COMBINED TOTAL",
    filterAll: "All",
    filterIn: "In",
    filterOut: "Out",
    allMethods: "All Methods",
    clearFilter: "All Dates",
    colDate: "Date & Time",
    colType: "Type",
    colCategory: "Category",
    colMethod: "Method",
    colAmount: "Amount",
    colDetails: "Details",
    colStaff: "Staff"
  },
  ar: {
    brandSub: "مساحة عمل مشتركة • المقطم",
    authTitle: "دخول نظام التشغيل",
    authDesc: "يبدأ يوم العمل الساعة ١٠ صباحاً. أدخل اسمك وكلمة المرور لفتح النظام والمزامنة.",
    backendUrlLabel: "رابط جوجل سكريبت (/exec)",
    staffNameLabel: "اسم الموظف المسؤول",
    pinLabel: "رمز الدخول السري",
    unlockBtn: "فتح ومزامنة النظام",
    changeBackendUrl: "إعداد رابط الخادم",
    inChargeLabel: "المسؤول",
    tabOverview: "نظرة عامة",
    tabLive: "النشاط المباشر",
    tabCrm: "المبيعات والمتابعة",
    tabCalendar: "التقويم والحجوزات",
    tabAccounting: "الحسابات والدرج",
    notificationsTitle: "التنبيهات والتذكيرات",
    addReminder: "+ إضافة تذكير",
    overviewTitle: "نظرة عامة",
    overviewSub: "متابعة حية للعملاء، الإيرادات، الدرج، وتقارير تسليم الورديات.",
    periodToday: "اليوم",
    periodYesterday: "أمس",
    periodWeek: "هذا الأسبوع",
    periodMonth: "هذا الشهر",
    periodCustom: "فترة مخصصة",
    shiftStatusLabel: "يوم العمل (يفتح ١٠ صباحاً)",
    swapShiftBtn: "تبديل الوردية",
    editDayBtn: "تعديل سجل اليوم",
    endDayBtn: "إنهاء اليوم وجرد الدرج",
    kpiRevenue: "إجمالي الإيرادات",
    kpiCustomers: "العملاء",
    kpiNetCash: "الدرج الكاش والصافي",
    kpiConversion: "نسبة إغلاق العملاء",
    funnelTitle: "رحلة العميل معنا",
    spaceBreakdownLabel: "الإيرادات حسب المساحة والمشروبات",
    recentActivityLabel: "حركة اليوم وتسليم الورديات",
    liveTitle: "النشاط المباشر",
    liveSub: "خريطة تفاعلية ثلاثية الأبعاد، تسجيل الدخول، إضافة زيارات فائتة، وإغلاق الحساب.",
    liveSearchPlaceholder: "ابحث بالاسم أو الرقم أو آخر ٤ أرقام...",
    customSessionBtn: "+ زيارة مخصصة / فائتة",
    newClientCheckIn: "+ دخول عميل",
    legendFree: "متاح",
    legendBusy: "مشغول",
    legendAuditorium: "القاعة كاملة",
    viewAll: "عرض كامل",
    spaceCommon: "المساحة (٢٤)",
    spaceUpstairs: "العلوي",
    spaceMeeting: "الاجتماعات",
    spaceClassroom: "الكلاس روم",
    spaceAuditorium: "القاعة كاملة",
    mapHint: "اسحب للتدوير • قرّب بالماوس • اضغط على أي مقعد أو غرفة للدخول أو إغلاق الحساب",
    activeSessionsLabel: "الجلسات المفتوحة الآن",
    crmTitle: "المبيعات وعلاقات العملاء",
    crmSub: "متابعة العملاء المحتملين، مراحل التواصل، أسباب الخسارة، وعقود المكتب الافتراضي.",
    virtualOfficeBtn: "عقد مكتب افتراضي",
    newLeadBtn: "+ عميل محتمل جديد",
    stageOngoing: "محادثات جارية",
    stageWon: "عملاء تم إغلاقهم",
    stageLost: "لم يتم الاتفاق",
    stageContracts: "عقود المكتب الافتراضي",
    crmSearchPlaceholder: "بحث في العملاء...",
    selectLeadHint: "اختر عميلاً من القائمة لتسجيل متابعة أو تحديث حالته.",
    calendarTitle: "التقويم والحجوزات",
    calendarSub: "حجز غرفة الاجتماعات أو الكلاس روم أو القاعة كاملة مع الربط بجوجل كالندر.",
    newBookingBtn: "+ حجز جديد",
    upcomingBookingsLabel: "الحجوزات القادمة",
    accountingTitle: "الحسابات والدرج",
    accountingSub: "الأرصدة الحية للدرج الكاش وإنستاباي وفودافون كاش مع كل حركات الداخل والخارج.",
    newTxInBtn: "+ وارد (فلوس داخلة)",
    newTxOutBtn: "- منصرف (فلوس خارجة)",
    balCash: "الدرج الكاش",
    balInstapay: "إنستاباي",
    balVodafone: "فودافون كاش",
    balTotal: "الإجمالي الكلي",
    filterAll: "الكل",
    filterIn: "وارد",
    filterOut: "منصرف",
    allMethods: "كل الطرق",
    clearFilter: "كل التواريخ",
    colDate: "التاريخ والوقت",
    colType: "النوع",
    colCategory: "البند",
    colMethod: "الطريقة",
    colAmount: "المبلغ",
    colDetails: "التفاصيل",
    colStaff: "بواسطة"
  }
};

window.currentLang = localStorage.getItem("sm_lang") || "en";

function t(key) {
  return (I18N[window.currentLang] && I18N[window.currentLang][key]) || I18N.en[key] || key;
}

function applyLanguage(lang) {
  window.currentLang = lang;
  localStorage.setItem("sm_lang", lang);
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";

  document.querySelectorAll("[data-i18n]").forEach((el) => {
    el.textContent = t(el.dataset.i18n);
  });
  document.querySelectorAll("[data-i18n-placeholder]").forEach((el) => {
    el.placeholder = t(el.dataset.i18nPlaceholder);
  });

  const btn = document.getElementById("langToggleBtn");
  if (btn) btn.textContent = lang === "ar" ? "EN" : "AR";
  const authLangBtn = document.getElementById("authLangBtn");
  if (authLangBtn) authLangBtn.textContent = lang === "ar" ? "English" : "العربية";
}

function toWesternDigits(str) {
  if (str === null || str === undefined) return "";
  return String(str).replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d));
}

function normalizePhone(raw) {
  let digits = toWesternDigits(raw).replace(/\D/g, "");
  if (digits.startsWith("0020")) digits = digits.slice(4);
  else if (digits.startsWith("20") && digits.length >= 12) digits = digits.slice(2);
  if (digits.length === 10 && digits.startsWith("1")) digits = "0" + digits;
  return digits;
}

function normalizeSearchText(raw) {
  return toWesternDigits(String(raw || ""))
    .toLowerCase()
    .trim()
    .replace(/[أإآ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/\s+/g, " ");
}

function fuzzyMatch(query, target) {
  const q = normalizeSearchText(query);
  const tStr = normalizeSearchText(target);
  if (!q) return true;
  if (tStr.includes(q)) return true;
  let qi = 0;
  for (let i = 0; i < tStr.length && qi < q.length; i++) {
    if (tStr[i] === q[qi]) qi++;
  }
  return qi === q.length;
}
