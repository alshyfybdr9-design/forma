/* =========================================================
   FORMA — six live website previews
   Each preview is a fixed 1200 × 800 design canvas that is
   scaled down to fit its container. No iframes, no network.
   ========================================================= */
(function () {
  "use strict";

  var DESIGN_W = 1200;
  var DESIGN_H = 800;

  var WA_ICON =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.5 3.5A11.8 11.8 0 0 0 12.1 0C5.6 0 .3 5.3.3 11.8c0 2.1.5 4.1 1.6 5.9L.2 24l6.5-1.7c1.7.9 3.6 1.4 5.5 1.4h.1c6.5 0 11.8-5.3 11.8-11.8 0-3.2-1.2-6.1-3.6-8.4ZM12.2 21.7c-1.8 0-3.5-.5-5-1.4l-.4-.2-3.7 1 1-3.6-.2-.4a9.8 9.8 0 0 1-1.5-5.3c0-5.4 4.4-9.8 9.9-9.8 2.6 0 5.1 1 6.9 2.9a9.7 9.7 0 0 1 2.9 6.9c0 5.4-4.5 9.9-9.9 9.9Zm5.4-7.3c-.3-.1-1.8-.9-2-1-.3-.1-.5-.1-.7.1-.2.3-.8 1-.9 1.2-.2.2-.3.2-.6.1-.3-.1-1.2-.5-2.4-1.5-.9-.8-1.5-1.8-1.7-2.1-.2-.3 0-.4.1-.6l.4-.5c.1-.2.2-.3.3-.5.1-.2 0-.4 0-.5 0-.1-.7-1.6-.9-2.2-.2-.6-.5-.5-.7-.5h-.6c-.2 0-.5.1-.8.4-.3.3-1 1-1 2.4s1.1 2.8 1.2 3c.1.2 2.1 3.2 5 4.5.7.3 1.3.5 1.7.6.7.2 1.4.2 1.9.1.6-.1 1.8-.7 2-1.4.3-.7.3-1.3.2-1.4-.1-.1-.3-.2-.6-.3Z" fill="currentColor"/></svg>';

  var SITES = {
    /* -------------------------------------------------------
       1. RASHFA — specialty coffee
       ------------------------------------------------------- */
    rashfa: {
      name: "رَشفة",
      url: "rashfa.forma.site",
      html:
        '<div class="pv pv--rashfa">' +
        '<header class="pv-nav">' +
        '<div class="pv-logo"><span class="pv-logo-mark">ر</span> رَشفة</div>' +
        '<nav class="pv-links"><span>المنيو</span><span>قصتنا</span><span>الفروع</span><span>الهدايا</span></nav>' +
        '<span class="pv-btn">اطلب الآن</span>' +
        "</header>" +
        '<section class="pv-hero rs-hero">' +
        '<div class="pv-copy rs-copy">' +
        '<span class="pv-eyebrow">محمصة مختصة · الرياض</span>' +
        '<h1 class="pv-title">قهوة تُروى…<br><em>ولا تُنسى.</em></h1>' +
        "<p>حبوب مختارة من مزارع صغيرة، نحمّصها كل أسبوع ونقدّمها على مهل — لأن القهوة تستاهل.</p>" +
        '<div class="pv-actions rs-actions"><span class="pv-btn">اكتشف المنيو</span><span class="pv-btn pv-btn--outline">زيارة الفرع</span></div>' +
        '<div class="rs-meta"><b>4.9</b><small>من ٨٤٠ زائر</small><i></i><b>٧ص – ١١م</b><small>يوميًا</small></div>' +
        "</div>" +
        '<div class="rs-gallery">' +
        '<div class="rs-main-img"><img src="/forma-studio/assets/img/coffee.webp" alt=""></div>' +
        '<div class="rs-small-img"><img src="/forma-studio/assets/img/cafe.webp" alt=""></div>' +
        '<span class="rs-badge">تحميص طازج<br>كل أسبوع</span>' +
        '<div class="rs-float-card"><b>لاتيه الشتاء</b><small>حبهان · عسل · قرفة</small></div>' +
        "</div>" +
        "</section>" +
        '<div class="pv-strip"><span>حبوب مختصة</span><i>✦</i><span>تحميص أسبوعي</span><i>✦</i><span>حلويات بيتية</span><i>✦</i><span>جلسات هادئة</span><i>✦</i><span>قهوة على السريع</span></div>' +
        '<section class="pv-sub">' +
        '<div class="pv-sub-head"><h3>من المنيو</h3><span>يتجدد كل موسم</span></div>' +
        '<div class="rs-menu-grid">' +
        '<div class="rs-menu-item"><span>ساخن</span><b>فلات وايت <i>١٨ ر.س</i></b></div>' +
        '<div class="rs-menu-item"><span>مختص</span><b>في ٦٠ <i>٢٢ ر.س</i></b></div>' +
        '<div class="rs-menu-item"><span>بارد</span><b>كولد برو <i>٢٠ ر.س</i></b></div>' +
        "</div>" +
        "</section>" +
        '<section class="pv-extra">' +
        '<div class="pv-extra-head"><h3>الفرع الرئيسي</h3><span>الياسمين · الرياض</span></div>' +
        '<div class="rs-menu-grid">' +
        '<div class="rs-menu-item"><span>العنوان</span><b>طريق الياسمين <i>↗</i></b></div>' +
        '<div class="rs-menu-item"><span>التوصيل</span><b>خلال ٣٠ دقيقة <i>↗</i></b></div>' +
        '<div class="rs-menu-item"><span>الهدايا</span><b>باقات القهوة <i>↗</i></b></div>' +
        "</div>" +
        "</section>" +
        "</div>"
    },

    /* -------------------------------------------------------
       2. ABAQ — perfume atelier
       ------------------------------------------------------- */
    abaq: {
      name: "عَبق",
      url: "abaq.forma.site",
      html:
        '<div class="pv pv--abaq">' +
        '<header class="pv-nav">' +
        '<div class="pv-logo">عَبق <small>ATELIER DE PARFUM</small></div>' +
        '<nav class="pv-links"><span>المجموعة</span><span>حكايتنا</span><span>المكوّنات</span><span>الهدايا</span></nav>' +
        '<span class="pv-btn pv-btn--line">تسوّق العطر</span>' +
        "</header>" +
        '<section class="pv-hero ab-hero">' +
        '<div class="pv-copy ab-copy">' +
        '<span class="pv-eyebrow">مجموعة الشتاء ٢٠٢٦</span>' +
        '<h1 class="pv-title">عطرك…<br><em>توقيعك.</em></h1>' +
        "<p>تركيبات شرقية تُصنع يدويًا بكميات صغيرة، من العود الكمبودي إلى المسك الأبيض.</p>" +
        '<div class="ab-actions"><span class="pv-btn pv-btn--gold">اكتشف المجموعة</span><span class="ab-link">اقرأ حكاية العطر ←</span></div>' +
        '<div class="ab-notes"><span>عود</span><i></i><span>عنبر</span><i></i><span>مسك أبيض</span></div>' +
        "</div>" +
        '<div class="ab-visual">' +
        '<div class="ab-arch"><img src="/forma-studio/assets/img/perfume.webp" alt=""></div>' +
        '<span class="ab-stamp">HAND<br>POURED<br>RIYADH</span>' +
        '<div class="ab-card"><span>الأكثر طلبًا</span><b>ليل عَبق</b><small>50ML · 680 ر.س</small></div>' +
        "</div>" +
        "</section>" +
        '<div class="pv-strip"><span>صناعة يدوية</span><i>✦</i><span>كميات محدودة</span><i>✦</i><span>عود كمبودي</span><i>✦</i><span>تغليف فاخر</span><i>✦</i><span>توصيل مجاني</span></div>' +
        '<section class="pv-sub ab-sub">' +
        '<div class="pv-sub-head"><h3>لماذا عَبق</h3><span>تفاصيل صغيرة تصنع الفرق</span></div>' +
        '<div class="ab-values">' +
        '<div class="ab-value"><span>✦</span><div><b>تركيز عالٍ</b>يدوم أكثر من ١٢ ساعة</div></div>' +
        '<div class="ab-value"><span>✦</span><div><b>مكوّنات نادرة</b>من مصادر مسؤولة</div></div>' +
        '<div class="ab-value"><span>✦</span><div><b>تغليف هدايا</b>جاهز مع بطاقة</div></div>' +
        "</div>" +
        "</section>" +
        '<section class="pv-extra">' +
        '<div class="pv-extra-head"><h3>مختاراتنا</h3><span>اكتشف المجموعة كاملة</span></div>' +
        '<div class="ab-products">' +
        '<div class="ab-product"><span class="ab-bottle" style="--b1:#8a5a2e;--b2:#3a2110"></span><div><b>ليل عَبق</b><small>عود · عنبر · مسك</small></div></div>' +
        '<div class="ab-product"><span class="ab-bottle" style="--b1:#d9b36c;--b2:#8a6426"></span><div><b>شمس العصر</b><small>ياسمين · فانيلا</small></div></div>' +
        '<div class="ab-product"><span class="ab-bottle" style="--b1:#7b3f4a;--b2:#3d1d24"></span><div><b>وردة طائف</b><small>ورد · بخور · خشب</small></div></div>' +
        "</div>" +
        "</section>" +
        "</div>"
    },

    /* -------------------------------------------------------
       3. IBTISAMA — dental clinic
       ------------------------------------------------------- */
    ibtisama: {
      name: "ابتسامة",
      url: "ibtisama.forma.site",
      html:
        '<div class="pv pv--ibtisama">' +
        '<header class="pv-nav">' +
        '<div class="pv-logo"><span class="pv-logo-mark">✚</span> ابتسامة</div>' +
        '<nav class="pv-links"><span>خدماتنا</span><span>الأطباء</span><span>التأمين</span><span>آراء المرضى</span></nav>' +
        '<span class="pv-btn">احجز موعدك</span>' +
        "</header>" +
        '<section class="pv-hero ib-hero">' +
        '<div class="pv-copy ib-copy">' +
        '<span class="pv-eyebrow">عيادة أسنان عائلية · جدة</span>' +
        '<h1 class="pv-title">ابتسامة تبدأ<br><em>بزيارة واحدة.</em></h1>' +
        "<p>رعاية لطيفة وأجهزة حديثة، وفريق يشرح لك كل خطوة قبل ما تبدأ — بدون قلق.</p>" +
        '<div class="ib-actions"><span class="pv-btn">احجز موعدك</span><div class="ib-phone">أو اتصل بنا<b dir="ltr">+966 12 555 0142</b></div></div>' +
        '<div class="ib-trust"><span>بدون ألم</span><span>أجهزة رقمية</span><span>تأمين طبي</span><span>مواعيد مسائية</span></div>' +
        "</div>" +
        '<div class="ib-visual">' +
        '<div class="ib-img"><img src="/forma-studio/assets/img/dental.webp" alt=""></div>' +
        '<div class="ib-rating"><b>4.9 ★</b><small>٦٢٠ تقييمًا</small></div>' +
        '<div class="ib-doc"><span>س</span><div><b>د. سارة الحربي</b><small>أخصائية تجميل الأسنان</small></div></div>' +
        '<span class="ib-plus">+</span>' +
        "</div>" +
        "</section>" +
        '<div class="pv-strip"><span>تقويم شفاف</span><i>✦</i><span>تبييض بالليزر</span><i>✦</i><span>زراعة أسنان</span><i>✦</i><span>طب أطفال</span><i>✦</i><span>تنظيف دوري</span></div>' +
        '<section class="pv-sub ib-sub">' +
        '<div class="ib-insurance"><p>نتعامل مع أبرز شركات التأمين في المملكة</p><div class="ib-logos"><span>بوبا</span><span>تعاونية</span><span>ملاذ</span><span>الراجحي</span></div></div>' +
        '<div class="ib-services">' +
        '<div class="ib-service"><span>✧</span><div><b>تقويم شفاف</b><small>بدون أسلاك معدنية</small></div></div>' +
        '<div class="ib-service"><span>☼</span><div><b>تبييض بالليزر</b><small>جلسة واحدة</small></div></div>' +
        '<div class="ib-service"><span>✚</span><div><b>زراعة أسنان</b><small>ضمان ١٠ سنوات</small></div></div>' +
        "</div>" +
        "</section>" +
        '<section class="pv-extra">' +
        '<div class="pv-extra-head"><h3>فريقك الطبي</h3><span>خبرة تتجاوز ١٥ سنة</span></div>' +
        '<div class="ib-services">' +
        '<div class="ib-service"><span>س</span><div><b>د. سارة الحربي</b><small>تجميل وتقويم</small></div></div>' +
        '<div class="ib-service"><span>م</span><div><b>د. محمد الزهراني</b><small>زراعة وجراحة</small></div></div>' +
        '<div class="ib-service"><span>ن</span><div><b>د. نورة السالم</b><small>طب أسنان الأطفال</small></div></div>' +
        "</div>" +
        "</section>" +
        "</div>"
    },

    /* -------------------------------------------------------
       4. TAVOLA — Italian restaurant
       ------------------------------------------------------- */
    tavola: {
      name: "تافولا",
      url: "tavola.forma.site",
      html:
        '<div class="pv pv--tavola">' +
        '<header class="pv-nav">' +
        '<div class="pv-logo">تافولا <small>TRATTORIA</small></div>' +
        '<nav class="pv-links"><span>المنيو</span><span>أطباقنا</span><span>الحجز</span><span>المناسبات</span></nav>' +
        '<span class="pv-btn">احجز طاولة</span>' +
        "</header>" +
        '<section class="tv-hero">' +
        '<img src="/forma-studio/assets/img/restaurant.webp" alt="">' +
        '<div class="tv-copy">' +
        '<span class="pv-eyebrow">مطبخ إيطالي · الرياض</span>' +
        '<h1 class="pv-title">على طاولة<br><em>واحدة.</em></h1>' +
        "<p>معكرونة طازجة، عجينة تُخمّر ٤٨ ساعة، ومكوّنات موسمية تصل كل صباح.</p>" +
        '<div class="pv-actions"><span class="pv-btn pv-btn--gold">احجز طاولة</span><span class="pv-btn pv-btn--glass">شاهد المنيو</span></div>' +
        "</div>" +
        '<div class="tv-rating">4.8<span>★★★★★</span><small>١٫٢ ألف تقييم</small></div>' +
        '<div class="tv-hours"><i></i> مفتوح الآن حتى ١٢ منتصف الليل</div>' +
        "</section>" +
        '<div class="pv-strip"><span>عجينة طازجة</span><i>✦</i><span>أفران حجرية</span><i>✦</i><span>نبيذ إيطالي</span><i>✦</i><span>جلسة خارجية</span><i>✦</i><span>مناسبات خاصة</span></div>' +
        '<section class="pv-sub tv-sub">' +
        '<div class="pv-sub-head"><h3>أطباق تافولا</h3><span>من قلب إيطاليا</span></div>' +
        '<div class="tv-signature">' +
        '<div class="tv-dish"><span>✧</span><div><b>تروفوليني</b><small>كمأة · بارميزان</small></div></div>' +
        '<div class="tv-dish"><span>☼</span><div><b>بيتزا مارغريتا</b><small>طازجة من الفرن</small></div></div>' +
        '<div class="tv-dish"><span>✚</span><div><b>تيراميسو</b><small>وصفة العائلة</small></div></div>' +
        "</div>" +
        "</section>" +
        '<section class="pv-extra">' +
        '<div class="pv-extra-head"><h3>من المنيو</h3><span>أسعار شاملة الضريبة</span></div>' +
        '<div class="tv-menu">' +
        '<div class="tv-menu-img"><img src="/forma-studio/assets/img/food.webp" alt=""></div>' +
        '<div class="tv-menu-list">' +
        '<div class="tv-menu-row"><b>بوراتا بالطماطم</b><span>مقبلات</span><i>٤٢ ر.س</i></div>' +
        '<div class="tv-menu-row"><b>رافيولي الكمأة</b><span>رئيسي</span><i>٦٨ ر.س</i></div>' +
        '<div class="tv-menu-row"><b>ريزوتو الفطر</b><span>رئيسي</span><i>٥٤ ر.س</i></div>' +
        '<div class="tv-menu-row"><b>تيراميسو</b><span>حلو</span><i>٢٨ ر.س</i></div>' +
        "</div>" +
        "</div>" +
        "</section>" +
        "</div>"
    },

    /* -------------------------------------------------------
       5. LINA — portfolio
       ------------------------------------------------------- */
    lina: {
      name: "لينا",
      url: "lina.forma.site",
      html:
        '<div class="pv pv--lina">' +
        '<header class="pv-nav">' +
        '<div class="pv-logo">لينا<i>.</i></div>' +
        '<nav class="pv-links"><span>أعمالي</span><span>خدماتي</span><span>عني</span><span>تواصل</span></nav>' +
        '<span class="pv-btn">لنعمل معًا</span>' +
        "</header>" +
        '<section class="pv-hero ln-hero">' +
        '<div class="pv-copy ln-copy">' +
        '<span class="pv-eyebrow">مصممة هوية بصرية · الرياض</span>' +
        '<h1 class="pv-title">أصنع علامات<br><em>تُحبّها العيون.</em></h1>' +
        "<p>هويات بصرية وتغليف وتجارب رقمية لعلامات طموحة. من الفكرة الأولى إلى آخر تفصيلة.</p>" +
        '<div class="ln-actions"><span class="pv-btn pv-btn--sun">شاهد أعمالي</span><span class="ln-link">حمّل السيرة الذاتية</span></div>' +
        '<div class="ln-clients"><span>مقهى رَشفة</span><span>عَبق</span><span>سُكنى</span><span>استوديو نون</span></div>' +
        "</div>" +
        '<div class="ln-visual">' +
        '<div class="ln-grid"></div>' +
        '<div class="ln-photo"><img src="/forma-studio/assets/img/designer.webp" alt=""></div>' +
        '<span class="ln-sticker">OPEN FOR<br>PROJECTS<br>2026 ✦</span>' +
        '<div class="ln-badge"><b>+40</b><br>علامة تجارية</div>' +
        "</div>" +
        "</section>" +
        '<div class="pv-strip"><span>هوية بصرية</span><i>✦</i><span>تغليف</span><i>✦</i><span>تصميم رقمي</span><i>✦</i><span>إدارة فنية</span><i>✦</i><span>استشارات</span></div>' +
        '<section class="pv-sub ln-sub">' +
        '<div class="ln-logos"><p>عملت مع علامات مثل</p><b>RASHFA</b><b>ABAQ</b><b>SUKNA</b><b>NOON</b></div>' +
        "</section>" +
        '<section class="pv-extra ln-projects">' +
        '<div class="pv-extra-head"><h3>مختارات من أعمالي</h3><span>٢٠٢٤ – ٢٠٢٦</span></div>' +
        '<div class="ln-project-grid">' +
        '<div class="ln-project"><div class="ln-project-img"><img src="/forma-studio/assets/img/coffee.webp" alt=""></div><div class="ln-project-meta"><b>هوية رَشفة</b><small>هوية وتغليف</small></div></div>' +
        '<div class="ln-project"><div class="ln-project-img"><img src="/forma-studio/assets/img/fashion.webp" alt=""></div><div class="ln-project-meta"><b>حملة نون</b><small>إدارة فنية</small></div></div>' +
        '<div class="ln-project"><div class="ln-project-img"><img src="/forma-studio/assets/img/bakery.webp" alt=""></div><div class="ln-project-meta"><b>تغليف حلويات</b><small>تغليف</small></div></div>' +
        "</div>" +
        "</section>" +
        "</div>"
    },

    /* -------------------------------------------------------
       6. SUKNA — real estate
       ------------------------------------------------------- */
    sukna: {
      name: "سُكنى",
      url: "sukna.forma.site",
      html:
        '<div class="pv pv--sukna">' +
        '<header class="pv-nav">' +
        '<div class="pv-logo">سُكنى <small>REAL ESTATE</small></div>' +
        '<nav class="pv-links"><span>العقارات</span><span>الأحياء</span><span>عن سُكنى</span><span>تواصل</span></nav>' +
        '<span class="pv-btn pv-btn--dark">أضف عقارك</span>' +
        "</header>" +
        '<section class="pv-hero sk-hero">' +
        '<div class="pv-copy sk-copy">' +
        '<span class="pv-eyebrow">عقارات مختارة · الرياض</span>' +
        '<h1 class="pv-title">بيت يشبه<br><em>حياتك.</em></h1>' +
        "<p>عقارات سكنية وتجارية مختارة بعناية، مع فريق يرشدك من المعاينة حتى المفتاح.</p>" +
        '<div class="sk-search"><span>الحي أو المدينة</span><i></i><span>نوع العقار</span><b>ابحث</b></div>' +
        '<div class="sk-stats"><div><b>+٢٤٠</b><small>عقار متاح</small></div><div><b>١٢</b><small>حيًا مختارًا</small></div><div><b>٩٨٪</b><small>رضا العملاء</small></div></div>' +
        "</div>" +
        '<div class="sk-visual">' +
        '<div class="sk-img"><img src="/forma-studio/assets/img/realestate.webp" alt=""></div>' +
        '<span class="sk-tag">متاح الآن</span>' +
        '<div class="sk-card"><span>فيلا النخيل</span><b>٤ غرف · ٣٢٠ م²</b><small>2.4 مليون ر.س · تقسيط متاح</small></div>' +
        "</div>" +
        "</section>" +
        '<div class="pv-strip"><span>عقارات موثقة</span><i>✦</i><span>معاينة افتراضية</span><i>✦</i><span>تمويل بنكي</span><i>✦</i><span>إدارة أملاك</span><i>✦</i><span>استشارة مجانية</span></div>' +
        '<section class="pv-sub sk-sub">' +
        '<div class="pv-sub-head"><h3>لماذا سُكنى</h3><span>خطوات واضحة من البداية</span></div>' +
        '<div class="sk-perks">' +
        '<div class="sk-perk"><span>✓</span><div><b>توثيق كامل</b>قبل المعاينة</div></div>' +
        '<div class="sk-perk"><span>✓</span><div><b>تمويل ميسّر</b>بأفضل البنوك</div></div>' +
        '<div class="sk-perk"><span>✓</span><div><b>مستشار خاص</b>معك حتى التسليم</div></div>' +
        "</div>" +
        "</section>" +
        '<section class="pv-extra">' +
        '<div class="pv-extra-head"><h3>عقارات مختارة لك</h3><span>شاهد الكل</span></div>' +
        '<div class="sk-properties">' +
        '<div class="sk-property"><div class="sk-property-img"><img src="/forma-studio/assets/img/realestate.webp" alt=""></div><div class="sk-property-meta"><b>فيلا الياسمين</b><small>٣٫٢ مليون</small></div></div>' +
        '<div class="sk-property"><div class="sk-property-img"><img src="/forma-studio/assets/img/office.webp" alt=""></div><div class="sk-property-meta"><b>مكتب العليا</b><small>٨٥ ألف / سنة</small></div></div>' +
        '<div class="sk-property"><div class="sk-property-img"><img src="/forma-studio/assets/img/cafe.webp" alt=""></div><div class="sk-property-meta"><b>محل تجاري</b><small>٦٠ ألف / سنة</small></div></div>' +
        "</div>" +
        "</section>" +
        "</div>"
    }
  };

  var ORDER = ["rashfa", "abaq", "ibtisama", "tavola", "lina", "sukna"];

  var observed = new WeakSet();
  var resizeObserver = null;

  if (typeof ResizeObserver !== "undefined") {
    resizeObserver = new ResizeObserver(function (entries) {
      entries.forEach(function (entry) {
        var stage = entry.target.querySelector(".pv-stage");
        if (stage) fit(stage);
      });
    });
  }

  function mount(stage, key) {
    if (!stage || !SITES[key]) return;
    var site = SITES[key];
    var isHero = stage.id === "heroStage" || stage.hasAttribute("data-eager");

    if (stage.dataset.mounted !== key) {
      stage.innerHTML = site.html;
      stage.dataset.mounted = key;
      stage.setAttribute("aria-label", "معاينة موقع " + site.name);
      var imgs = stage.querySelectorAll("img");
      for (var i = 0; i < imgs.length; i++) {
        imgs[i].loading = isHero ? "eager" : "lazy";
        imgs[i].decoding = "async";
      }
    }

    fit(stage);

    var wrap = stage.parentElement;
    if (wrap && resizeObserver && !observed.has(wrap)) {
      observed.add(wrap);
      resizeObserver.observe(wrap);
    }
  }

  function fit(stage) {
    var wrap = stage.parentElement;
    if (!wrap) return;
    var width = wrap.clientWidth;
    if (!width) return;
    var scale = width / DESIGN_W;
    stage.style.transform = "scale(" + scale + ")";
  }

  function mountAll(root) {
    root = root || document;
    var stages = root.querySelectorAll(".pv-stage[data-preview]");
    for (var i = 0; i < stages.length; i++) {
      mount(stages[i], stages[i].dataset.preview);
    }
  }

  function fitAll(root) {
    root = root || document;
    var stages = root.querySelectorAll(".pv-stage");
    for (var i = 0; i < stages.length; i++) fit(stages[i]);
  }

  function detect(prompt) {
    var text = String(prompt || "").toLowerCase();
    if (!text.trim()) return null;

    var names = {
      "رشفة": "rashfa",
      "رَشفة": "rashfa",
      "عَبق": "abaq",
      "عبق": "abaq",
      "ابتسامة": "ibtisama",
      "تافولا": "tavola",
      "لينا": "lina",
      "سُكنى": "sukna",
      "سكنى": "sukna"
    };
    var nameKeys = Object.keys(names);
    for (var n = 0; n < nameKeys.length; n++) {
      if (text.indexOf(nameKeys[n]) !== -1) return names[nameKeys[n]];
    }

    var rules = [
      [["مقهى", "قهوة", "كافيه", "كوفي", "coffee", "cafe"], "rashfa"],
      [["عطر", "عطور", "بخور", "perfume", "fragrance"], "abaq"],
      [["أسنان", "اسنان", "عيادة", "طبيب", "dental", "clinic"], "ibtisama"],
      [["مطعم", "إيطالي", "ايطالي", "طعام", "restaurant", "food", "بيتزا"], "tavola"],
      [["معرض", "أعمال", "اعمال", "مصمم", "مصممة", "portfolio", "designer"], "lina"],
      [["عقار", "عقارات", "شقة", "فيلا", "بيت", "real estate", "property"], "sukna"]
    ];
    for (var r = 0; r < rules.length; r++) {
      var words = rules[r][0];
      for (var w = 0; w < words.length; w++) {
        if (text.indexOf(words[w]) !== -1) return rules[r][1];
      }
    }
    return null;
  }

  function next(key) {
    var index = ORDER.indexOf(key);
    return ORDER[(index + 1) % ORDER.length];
  }

  function whatsapp() {
    return '<span class="pv-wa" aria-hidden="true">' + WA_ICON + "</span>";
  }

  function promo() {
    return '<div class="pv-promo"><span>✦</span> خصم ١٥٪ على أول طلب — استخدم كود <b>FORMA15</b></div>';
  }

  function floatCta(label) {
    return '<span class="pv-float-cta">' + label + " <span>←</span></span>";
  }

  window.FormaSites = {
    data: SITES,
    order: ORDER.slice(),
    design: { width: DESIGN_W, height: DESIGN_H },
    mount: mount,
    mountAll: mountAll,
    fit: fit,
    fitAll: fitAll,
    detect: detect,
    next: next,
    whatsapp: whatsapp,
    promo: promo,
    floatCta: floatCta
  };
})();
