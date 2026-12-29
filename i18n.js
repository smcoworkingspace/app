/**
 * S&M Coworking Space — Bilingual Dictionary (EN / AR) & Smart Fuzzy Normalizers
 */
const I18N = {
  en: {
    brandSub: "COWORKING",
    tabOverview: "Overview",
    tabLive: "Live & Activity",
    tabCrm: "Sales / CRM",
    tabCalendar: "Calendar",
    tabAccounting: "Accounting",
    staffLabel: "STAFF",
    staffPlaceholder: "Your name...",
    notificationsTitle: "REMINDERS & ALERTS",
    addReminder: "+ Add Reminder",
    overviewTitle: "Overview",
    overviewSub: "Live pulse of customers, revenue, funnel progress, and daily shift logs.",
    periodToday: "Today",
    periodYesterday: "Yesterday",
    periodWeek: "This Week",
    periodMonth: "This Month",
    periodCustom: "Custom",
    shiftStatusLabel: "OPERATING DAY",
    startDayBtn: "Start Day",
    editDayBtn: "Edit Day Log",
    endDayBtn: "End Day & Count Drawer",
    kpiRevenue: "TOTAL REVENUE",
    kpiCustomers: "CUSTOMERS SERVED",
    kpiNetCash: "NET DRAWER & WALLETS",
    kpiConversion: "CRM WIN RATE",
    funnelTitle: "HOW FAR A LEAD TRAVELS",
    spaceBreakdownLabel: "REVENUE BY SPACE & CAFETERIA",
    recentActivityLabel: "RECENT ACTIVITY & DAY LOGS",
    liveTitle: "Live & Activity",
    liveSub: "Check clients in on the 3D space map, search active tabs, and close out sessions.",
    liveSearchPlaceholder: "Search phone, last 4 digits, or name...",
    newClientCheckIn: "+ New Check-In",
    legendFree: "Free",
    legendBusy: "Occupied",
    legendAuditorium: "Auditorium Mode",
    spaceCommon: "Common (24)",
    spaceUpstairs: "Upstairs Study",
    spaceMeeting: "Meeting Room",
    spaceClassroom: "Classroom",
    spaceAuditorium: "Auditorium",
    mapHint: "Drag to rotate • Scroll to zoom • Click any seat or room to check in or close a tab",
    activeSessionsLabel: "ACTIVE TABS NOW",
    crmTitle: "Sales & CRM",
    crmSub: "Track prospects, follow-up stages, won/lost reasons, and generate Virtual Office contracts.",
    virtualOfficeBtn: "📄 Virtual Office Contract",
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
    accountingSub: "Live balances across Cash Drawer, InstaPay, and Vodafone Cash plus all manual In & Out logs.",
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
    brandSub: "مساحة عمل مشتركة",
    tabOverview: "نظرة عامة",
    tabLive: "النشاط المباشر",
    tabCrm: "المبيعات والمتابعة",
    tabCalendar: "التقويم والحجوزات",
    tabAccounting: "الحسابات والدرج",
    staffLabel: "الموظف",
    staffPlaceholder: "اكتب اسمك...",
    notificationsTitle: "التنبيهات والتذكيرات",
    addReminder: "+ إضافة تذكير",
    overviewTitle: "نظرة عامة",
    overviewSub: "متابعة سريعة للعملاء، الإيرادات، مراحل البيع، وسجل فتح وقفل اليوم.",
    periodToday: "اليوم",
    periodYesterday: "أمس",
    periodWeek: "هذا الأسبوع",
    periodMonth: "هذا الشهر",
    periodCustom: "فترة مخصصة",
    shiftStatusLabel: "حالة يوم العمل",
    startDayBtn: "بدء اليوم",
    editDayBtn: "تعديل يوم سابق",
    endDayBtn: "إنهاء اليوم وجرد الدرج",
    kpiRevenue: "إجمالي الإيرادات",
    kpiCustomers: "عدد العملاء",
    kpiNetCash: "صافي الدرج والمحافظ",
    kpiConversion: "نسبة إغلاق العملاء",
    funnelTitle: "رحلة العميل معنا",
    spaceBreakdownLabel: "الإيرادات حسب المساحة والمشروبات",
    recentActivityLabel: "أحدث الحركات وسجل الأيام",
    liveTitle: "النشاط المباشر",
    liveSub: "تسجيل دخول العملاء على الخريطة ثلاثية الأبعاد، البحث السريع، وإغلاق الحساب.",
    liveSearchPlaceholder: "ابحث بالاسم أو الرقم أو آخر ٤ أرقام...",
    newClientCheckIn: "+ دخول عميل",
    legendFree: "متاح",
    legendBusy: "مشغول",
    legendAuditorium: "وضع القاعة كاملة",
    spaceCommon: "المساحة المشتركة (٢٤)",
    spaceUpstairs: "مذاكرة الدور العلوي",
    spaceMeeting: "غرفة الاجتماعات",
    spaceClassroom: "قاعة التدريب",
    spaceAuditorium: "تأجير القاعة كاملة",
    mapHint: "اسحب للتدوير • قرّب بالماوس • اضغط على أي مقعد أو غرفة للدخول أو إغلاق الحساب",
    activeSessionsLabel: "الجلسات المفتوحة الآن",
    crmTitle: "المبيعات وعلاقات العملاء",
    crmSub: "متابعة العملاء المحتملين، مراحل التواصل، أسباب الخسارة، وإصدار عقود المكتب الافتراضي.",
    virtualOfficeBtn: "📄 عقد مكتب افتراضي",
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
    accountingSub: "الأرصدة الحالية للدرج الكاش وإنستاباي وفودافون كاش مع سجل الداخل والخارج.",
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
}

/**
 * Smart Human-Error-Proof Normalizers (Egyptian phones, Arabic-Indic numerals, Alef/Taa Marbuta)
 */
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

  // Subsequence / 1-char typo tolerance
  let qi = 0;
  for (let i = 0; i < tStr.length && qi < q.length; i++) {
    if (tStr[i] === q[qi]) qi++;
  }
  return qi === q.length;
}
