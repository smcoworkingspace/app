/**
 * S&M Coworking Space — Bilingual Dictionary (EN / AR) & Fuzzy Search Normalizers
 */
window.SM_FALLBACK_LOGO = "data:image/svg+xml;utf8," + encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 44"><rect width="120" height="44" rx="12" fill="#0E0E0A"/><text x="60" y="29" text-anchor="middle" font-family="Archivo,sans-serif" font-weight="800" font-size="22" fill="#F2E9E3">S&amp;M</text></svg>`
);

const I18N = {
  en: {
    brandSub: "AL HADABA AL WUSTA • MOKATTAM",
    authTitle: "Workspace Access",
    authDesc: "Opens at 10:00 AM daily. Enter your name and workspace passcode.",
    backendUrlLabel: "APPS SCRIPT WEB APP URL (/exec)",
    staffNameLabel: "STAFF NAME",
    pinLabel: "PASSCODE",
    unlockBtn: "Enter Workspace",
    changeBackendUrl: "Backend URL",
    tabOverview: "Overview",
    tabLive: "Live & Activity",
    tabCrm: "Sales / CRM",
    tabCalendar: "Calendar",
    tabAccounting: "Accounting",
    notificationsTitle: "REMINDERS",
    addReminder: "+ New Reminder",
    overviewTitle: "Overview",
    periodToday: "Today",
    periodYesterday: "Yesterday",
    periodWeek: "This Week",
    periodMonth: "This Month",
    periodCustom: "Custom",
    swapShiftBtn: "Swap Shift",
    editDayBtn: "Edit Day",
    endDayBtn: "End Day",
    kpiRevenue: "REVENUE",
    kpiCustomers: "CUSTOMERS",
    kpiNetCash: "CASH DRAWER",
    kpiConversion: "CRM WIN RATE",
    funnelTitle: "LEAD FUNNEL",
    spaceBreakdownLabel: "SPACE & CAFETERIA BREAKDOWN",
    recentActivityLabel: "ACTIVITY & LOGINS",
    liveTitle: "Live & Activity",
    liveSearchPlaceholder: "Search phone, last 4 digits, or name...",
    customSessionBtn: "+ Custom Visit",
    newClientCheckIn: "+ Check-In",
    legendFree: "Free",
    legendBusy: "Occupied",
    legendAuditorium: "Auditorium",
    viewAll: "Full View",
    spaceCommon: "Common (24)",
    spaceMeeting: "Meeting",
    spaceClassroom: "Classroom",
    spaceAuditorium: "Auditorium",
    mapHint: "Left-drag orbit • Right-drag or arrows to pan anywhere • Click seat/room to check in or update tab",
    activeSessionsLabel: "ACTIVE TABS",
    crmTitle: "Sales & CRM",
    virtualOfficeBtn: "New Contract",
    newLeadBtn: "+ New Lead",
    stageOngoing: "Ongoing",
    stageWon: "Won",
    stageLost: "Lost",
    stageContracts: "Contracts",
    crmSearchPlaceholder: "Filter...",
    selectLeadHint: "Select a lead or contract on the left.",
    calendarTitle: "Calendar",
    newBookingBtn: "+ New Booking",
    upcomingBookingsLabel: "UPCOMING BOOKINGS",
    accountingTitle: "Accounting",
    newTxInBtn: "+ Money In",
    newTxOutBtn: "- Money Out",
    balCash: "CASH DRAWER",
    balInstapay: "INSTAPAY",
    balVodafone: "VODAFONE CASH",
    balTotal: "TOTAL",
    filterAll: "All",
    filterIn: "In",
    filterOut: "Out",
    allMethods: "All Methods",
    clearFilter: "All Dates",
    colDate: "Date",
    colType: "Type",
    colCategory: "Category",
    colMethod: "Method",
    colAmount: "Amount",
    colDetails: "Details",
    colStaff: "Staff"
  },
  ar: {
    brandSub: "الهضبة الوسطى • المقطم",
    authTitle: "دخول مساحة العمل",
    authDesc: "يفتح يوم العمل الساعة ١٠ صباحاً. أدخل اسمك ورمز الدخول.",
    backendUrlLabel: "رابط جوجل سكريبت (/exec)",
    staffNameLabel: "اسم الموظف",
    pinLabel: "رمز الدخول",
    unlockBtn: "دخول النظام",
    changeBackendUrl: "رابط الخادم",
    tabOverview: "نظرة عامة",
    tabLive: "النشاط المباشر",
    tabCrm: "المبيعات والمتابعة",
    tabCalendar: "التقويم",
    tabAccounting: "الحسابات",
    notificationsTitle: "التذكيرات",
    addReminder: "+ تذكير جديد",
    overviewTitle: "نظرة عامة",
    periodToday: "اليوم",
    periodYesterday: "أمس",
    periodWeek: "هذا الأسبوع",
    periodMonth: "هذا الشهر",
    periodCustom: "مخصص",
    swapShiftBtn: "تبديل الوردية",
    editDayBtn: "تعديل اليوم",
    endDayBtn: "إنهاء اليوم",
    kpiRevenue: "الإيرادات",
    kpiCustomers: "العملاء",
    kpiNetCash: "الدرج الكاش",
    kpiConversion: "نسبة الإغلاق",
    funnelTitle: "مراحل العملاء",
    spaceBreakdownLabel: "المساحات والمشروبات",
    recentActivityLabel: "الحركات وتسجيل الدخول",
    liveTitle: "النشاط المباشر",
    liveSearchPlaceholder: "ابحث بالاسم أو الرقم أو آخر ٤ أرقام...",
    customSessionBtn: "+ زيارة مخصصة",
    newClientCheckIn: "+ تسجيل دخول",
    legendFree: "متاح",
    legendBusy: "مشغول",
    legendAuditorium: "القاعة كاملة",
    viewAll: "عرض كامل",
    spaceCommon: "المساحة (٢٤)",
    spaceMeeting: "الاجتماعات",
    spaceClassroom: "الكلاس روم",
    spaceAuditorium: "القاعة كاملة",
    mapHint: "اسحب للتدوير • كليك يمين أو الأسهم للتحرك • اضغط على أي مقعد أو غرفة للتعديل أو الإغلاق",
    activeSessionsLabel: "الجلسات المفتوحة",
    crmTitle: "المبيعات والمتابعة",
    virtualOfficeBtn: "عقد جديد",
    newLeadBtn: "+ عميل محتمل",
    stageOngoing: "جاري المتابعة",
    stageWon: "تم الاتفاق",
    stageLost: "لم يتم",
    stageContracts: "العقود",
    crmSearchPlaceholder: "بحث...",
    selectLeadHint: "اختر عميلاً أو عقداً من القائمة.",
    calendarTitle: "التقويم",
    newBookingBtn: "+ حجز جديد",
    upcomingBookingsLabel: "الحجوزات القادمة",
    accountingTitle: "الحسابات",
    newTxInBtn: "+ وارد",
    newTxOutBtn: "- منصرف",
    balCash: "الدرج الكاش",
    balInstapay: "إنستاباي",
    balVodafone: "فودافون كاش",
    balTotal: "الإجمالي",
    filterAll: "الكل",
    filterIn: "وارد",
    filterOut: "منصرف",
    allMethods: "كل الطرق",
    clearFilter: "كل التواريخ",
    colDate: "التاريخ",
    colType: "النوع",
    colCategory: "البند",
    colMethod: "الطريقة",
    colAmount: "المبلغ",
    colDetails: "التفاصيل",
    colStaff: "الموظف"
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
