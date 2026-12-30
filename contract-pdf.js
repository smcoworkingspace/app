/**
 * S&M Coworking Space — Virtual Office Arabic Legal Contract PDF Generator
 * Fixes blank-page capture by rendering in-viewport & awaiting font readiness.
 * Exact legal wording matching شركة فكر لإدارة الأصول العقارية 3-page PDF.
 */
window.SMContractPDF = {
  buildHtml(data) {
    const esc = (s) => String(s || "").replace(/[&<>"']/g, (c) => (
      { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]
    ));

    const dayNameAr = esc(data.dayNameAr || "............");
    const contractDate = esc(data.contractDate || "............");
    const startDate = esc(data.startDate || contractDate);
    const endDate = esc(data.endDate || "............");
    const officeNumber = esc(data.officeNumber || "2");
    const tradeName = esc(data.tradeName || "........................");
    const commercialActivity = esc(data.commercialActivity || "........................");
    const officeActivity = esc(data.officeActivity || data.commercialActivity || "........................");
    const repName = esc(data.repName || "........................");
    const nationalIdOrPassport = esc(data.nationalIdOrPassport || "........................");
    const annualRent = esc(data.annualRent ?? "3500");
    const servicesFee = esc(data.servicesFee ?? "0");
    const securityDeposit = esc(data.securityDeposit ?? "0");

    return `
      <div id="contractPrintRoot" dir="rtl" lang="ar" style="font-family: 'Amiri', 'Cairo', serif; color:#000000; line-height:1.72; font-size:13.5px; padding:24px 36px; background:#ffffff; width:794px; box-sizing:border-box;">
        <div style="text-align:center; margin-bottom:14px;">
          <div style="font-size:24px; font-weight:700;">شركة فِكر</div>
          <div style="font-size:13px;">لإدارة الأصول العقارية</div>
          <div style="font-size:17px; font-weight:700; margin-top:6px;">عقد إيجار مكتب داخل مركز أعمال مشترك</div>
        </div>

        <p style="margin:6px 0;">إنه في يوم <b>${dayNameAr}</b> الموافق <b>${contractDate}</b></p>
        <p style="margin:4px 0 8px;">تم الاتفاق والتراضي بين كل من:</p>

        <p style="margin:6px 0;"><b>أولاً:</b></p>
        <div style="padding-right:10px;">
          <div>شركة فكر لإدارة الأصول العقارية</div>
          <div>شركة ذات مسؤولية محدودة</div>
          <div>يمثلها السيد/ عادل محمد السيد عثمان</div>
          <div>بصفته: الممثل القانوني للشركة / فكر</div>
          <div>المدير العام، الجنسية / كندي</div>
          <div>جواز سفر رقم / p781052f</div>
          <div>عنوانها: عقار رقم 7333 شارع محمد فخري - الهضبة الوسطى – القاهرة – الدور الأرضي</div>
          <div>ويُشار إليها في هذا العقد بـ (الطرف الأول / المؤجر)</div>
        </div>

        <p style="margin:10px 0 4px;"><b>ثانياً:</b></p>
        <div style="padding-right:10px;">
          <div>الاسم التجاري: <b>${tradeName}</b> (فيما عدا استخدام الانترنت)</div>
          <div>النشاط التجاري: <b>${commercialActivity}</b></div>
          <div>يمثلها السيد/ <b>${repName}</b></div>
          <div>رقم الهوية/جواز السفر: <b>${nationalIdOrPassport}</b></div>
          <div>ويُشار إليها في هذا العقد بـ (الطرف الثاني / المستأجر)</div>
        </div>

        <p style="margin:10px 0;"><b>وبعد أن أقر الطرفان بأهليتهما القانونية للتصرف والتعاقد، اتفقا على ما يلي:</b></p>

        <p style="margin:6px 0;"><b>التمهيد:</b><br/>
        يمتلك الطرف الأول عدة مراكز أعمال ومكاتب إدارية تحت إشرافه الكامل، ويقوم بتأجير مساحات مكتبية داخل هذه المراكز لاستخدامها لأغراض العمل المكتبي والتجاري. ويقر الطرف الثاني بإطلاعه على المساحة المؤجرة وموافقته على الشروط التالية:</p>

        <p style="margin:6px 0;"><b>البند الأول:</b><br/>
        يُعد التمهيد أعلاه وجميع ملاحق هذا العقد جزءاً لا يتجزأ منه ومكملاً ومفسراً لأحكامه.</p>

        <p style="margin:6px 0;"><b>البند الثاني:</b><br/>
        بموجب هذا العقد، يؤجر الطرف الأول إلى الطرف الثاني المكتب رقم (<b>${officeNumber}</b>) الكائن في (عقار رقم 7333 شارع محمد فخري - المقطم - القاهرة) بغرض استخدامه كمكتب لممارسة نشاط (<b>${officeActivity}</b>) ولا يجوز للطرف الثاني تغيير النشاط إلا بموافقة كتابية من الطرف الأول.</p>

        <p style="margin:6px 0;"><b>البند الثالث:</b><br/>
        يبدأ هذا العقد من تاريخ <b>${startDate}</b> وينتهي في (<b>${endDate}</b>).</p>

        <div class="html2pdf__page-break"></div>

        <p style="margin:6px 0;">
        يُجدد تلقائياً ما لم يُخطر أحد الطرفين الآخر بعدم الرغبة في التجديد قبل (72) ساعة للعقود الشهرية أو (7) أيام للعقود نصف السنوية.<br/>
        يحق للطرف الثاني إلغاء العقد خلال سريانه بإشعار كتابي، شريطة سداد كامل الفترة المتبقية + تعويض قدره (<b>${annualRent}</b> جنيه).<br/>
        يحق للطرف الأول إلغاء العقد بإشعار إلكتروني أو مكتوب للطرف الثاني ضمن نفس المدد أعلاه.</p>

        <p style="margin:6px 0;"><b>البند الرابع:</b><br/>
        يلتزم الطرف الثاني بسداد قيمة الإيجار السنوي وقدرها (<b>${annualRent}</b> جنيه) جنيه مصري.<br/>
        بالإضافة إلى مبلغ (<b>${servicesFee}</b> جنيه) جنيه مقابل الخدمات (إنترنت، كهرباء، مياه، نظافة...)<br/>
        يدفع الطرف الثاني مبلغ تأمين قدره (<b>${securityDeposit}</b>) جنيه يُسترد بعد انتهاء العقد وسداد جميع الالتزامات.<br/>
        في حال تأخر السداد أكثر من 3 أيام، يحق للطرف الأول فسخ العقد تلقائياً مع الاحتفاظ بالتأمين دون إنذار.</p>

        <p style="margin:6px 0;"><b>البند الخامس:</b><br/>
        يلتزم الطرف الثاني بعدم القيام بأي نشاط غير قانوني أو مخل داخل المقر المؤجر، ويتحمل وحده المسؤولية المدنية والجنائية عن أي مخالفات أو أضرار ناتجة عن نشاطه أو عن موظفيه.</p>

        <p style="margin:6px 0;"><b>البند السادس:</b><br/>
        لا يجوز للطرف الثاني استخدام اسم الطرف الأول أو أي من علاماته التجارية. ويُسمح له فقط باستخدام عنوان المركز كمقر إداري بعد موافقة كتابية وسداد رسوم إضافية تحددها إدارة الطرف الأول.</p>

        <p style="margin:6px 0;"><b>البند السابع:</b><br/>
        لا يجوز للطرف الثاني تركيب أي تجهيزات (كابلات – معدات – ديكورات دائمة) داخل المكتب بدون موافقة كتابية من الطرف الأول.</p>

        <p style="margin:6px 0;"><b>البند الثامن:</b><br/>
        يلتزم الطرفان بالحفاظ على سرية جميع الشروط الواردة في هذا العقد وعدم إفشائها لأي طرف ثالث، إلا في حال وجود إلزام قانوني.</p>

        <p style="margin:6px 0;"><b>البند التاسع:</b><br/>
        لا يجوز للطرف الثاني التنازل عن هذا العقد أو تأجير المكتب من الباطن لأي طرف ثالث دون موافقة كتابية مسبقة من الطرف الأول.</p>

        <p style="margin:6px 0;"><b>البند العاشر:</b><br/>
        لا يجوز للطرف الثاني استخدام المكتب كضمان للحصول على تمويل أو التعاقد باسمه دون تفويض رسمي، ويكون مسؤولاً عن أي مخالفة.</p>

        <p style="margin:6px 0;"><b>البند الحادي عشر:</b><br/>
        لا يتحمل الطرف الأول أي مسؤولية عن خسائر تجارية أو تلف بيانات أو أعطال في الإنترنت إلا في حال وجود تقصير جسيم أو إهمال متعمد من طرفه.</p>

        <p style="margin:6px 0;"><b>البند الثاني عشر:</b><br/>
        يتحمل الطرف الثاني مسؤولية جميع ممتلكاته داخل المكتب، ويجب عليه تأمينها بالشكل المناسب. كما يكون مسؤولاً عن تصرفات موظفيه أو المترددين عليه.</p>

        <div class="html2pdf__page-break"></div>

        <p style="margin:6px 0;"><b>البند الثالث عشر:</b><br/>
        يلتزم الطرف الأول بتوفير خدمة إنترنت مستقرة عبر شركات مرخصة، ولا يضمن مستوى معين من الأداء. ويجب على الطرف الثاني اتخاذ الإجراءات الأمنية المناسبة لحماية بياناته.</p>

        <p style="margin:6px 0;"><b>البند الرابع عشر:</b><br/>
        لا يتحمل الطرف الأول أي مطالبات أو تعويضات مالية ناتجة عن أنشطة الطرف الثاني التجارية أو خسائره. كما لا يكون مسؤولاً عن تعاملاته مع عملائه أو وكلائه.</p>

        <p style="margin:6px 0;"><b>البند الخامس عشر:</b><br/>
        يلتزم الطرف الثاني بسداد:<br/>
        كافة الضرائب الحكومية والتراخيص الخاصة بنشاطه.<br/>
        أي رسوم أو ضرائب يتحملها الطرف الأول بالنيابة عنه نتيجة إشغاله للمكان.</p>

        <p style="margin:6px 0;"><b>البند السادس عشر:</b><br/>
        تخضع جميع بنود العقد لأحكام القانون المدني المصري. وفي حال نشوء أي نزاع، تكون محكمة مدينة نصر هي المختصة.</p>

        <p style="margin:6px 0;"><b>البند السابع عشر:</b><br/>
        حرر هذا العقد من نسختين بيد كل طرف نسخة للعمل بموجبها عند الحاجة.</p>

        <div style="margin-top:30px; display:flex; flex-direction:column; gap:22px; page-break-inside:avoid;">
          <div>
            <b>الطرف الأول (المؤجر)</b><br/>
            الاسم: ....................................................<br/>
            التوقيع: ..................................................
          </div>
          <div>
            <b>شاهد أول</b><br/>
            الاسم: ....................................................<br/>
            التوقيع: ..................................................
          </div>
          <div>
            <b>الطرف الثاني (المستأجر)</b><br/>
            الاسم: ....................................................<br/>
            التوقيع: ..................................................
          </div>
          <div>
            <b>شاهد ثاني</b><br/>
            الاسم: ....................................................<br/>
            التوقيع: ..................................................
          </div>
        </div>
      </div>
    `;
  },

  async downloadPdf(data) {
    const pad = document.getElementById("pdfRenderScratchpad");
    pad.innerHTML = this.buildHtml(data);
    pad.classList.remove("hidden");

    const filename = `SM_Virtual_Office_${(data.tradeName || "Contract").replace(/\s+/g, "_")}_${(data.contractDate || "today").replace(/\//g, "-")}.pdf`;

    try {
      if (document.fonts && document.fonts.ready) {
        await document.fonts.ready;
      }
      await new Promise((r) => setTimeout(r, 180));

      const targetEl = document.getElementById("contractPrintRoot");
      if (typeof html2pdf !== "undefined" && targetEl) {
        await html2pdf().set({
          margin: [6, 6, 6, 6],
          filename,
          image: { type: "jpeg", quality: 0.98 },
          html2canvas: {
            scale: 2,
            useCORS: true,
            backgroundColor: "#ffffff",
            scrollX: 0,
            scrollY: 0,
            windowWidth: 794
          },
          jsPDF: { unit: "mm", format: "a4", orientation: "portrait" },
          pagebreak: { mode: ["css", "legacy"] }
        }).from(targetEl).save();
      } else {
        const w = window.open("", "_blank");
        w.document.write(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>${filename}</title></head><body>${pad.innerHTML}</body></html>`);
        w.document.close();
        w.print();
      }
    } finally {
      pad.classList.add("hidden");
      pad.innerHTML = "";
    }
  }
};
