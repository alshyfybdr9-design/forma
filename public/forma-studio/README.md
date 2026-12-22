# استوديو فورما — نسخة الباك-إند الحقيقي

هذا المجلد هو نسخة الواجهة الأصلية من `forma-studio/` مربوطة بباك-إند FORMA الحقيقي (Next.js + Supabase + Gemini).
التصميم والألوان والخطوط والصور وملفات CSS مطابقة تمامًا للنسخة الأصلية؛ الفروقات الوحيدة:

| الملف | الفرق |
| --- | --- |
| `index.html` / `studio.html` | مسارات الأصول أصبحت `/forma-studio/assets/...`، والروابط الداخلية إلى `/` و`/studio`، وإضافة `forma-api.js`. |
| `assets/js/sites.js` | مسارات الصور فقط. |
| `assets/js/app.js` | نماذج الهبوط (الهيرو، الشرائح، القوالب، الفورم) تستدعي `FormaApi.generate` / `FormaApi.chat` بدل المحاكاة المحلية. |
| `assets/js/studio.js` | المحادثة والمعاينة والنشر والتراجع/الإعادة وتبديل القالب وأزرار الأقسام كلها متصلة بالـ API الفعلي. |
| `assets/js/forma-api.js` (جديد) | وسيط الاتصال: `/api/session`، `/api/projects`، `/api/projects/[id]`، `/chat` (SSE)، `/preview`، `/publish`، `/versions/[id]/restore`. |

## كيف تعمل

- الصفحة الرئيسية `/` والاستوديو `/studio` يُخدمان من Route Handlers في `src/app/route.ts` و`src/app/studio/route.ts`، ويعيدان نسخة مضمّنة من `public/forma-studio/index.html` و`studio.html` (يولّدها `scripts/embed-proto-html.mjs` تلقائيًا قبل `build`/`dev`). سبب استخدام Route Handlers بدل rewrites هو أن استضافة Netlify لم تطبّق `beforeFiles` rewrite إلى ملف داخل `public/`، بينما تعمل Route Handlers على كل من `next start` وNetlify. ملفات الأصول تبقى كما هي في `public/forma-studio/assets/`.
- `/studio` محمي عبر `src/proxy.ts`: غير المسجّل يُحوَّل إلى `/login?next=/studio`.
- مشروع جديد من الهبوط: يُحفظ النص في `sessionStorage`، ثم بعد تسجيل الدخول يُنشأ المشروع ويتولّد الموقع بـ Gemini ويُحوَّل المستخدم إلى `/studio?project=<id>`.
- الاستوديو: يجلب آخر مشروع للمستخدم تلقائيًا (أو المشروع المحدد في `?project=`)، ويعرض المعاينة من `/api/projects/[id]/preview` داخل `iframe` معزول (`sandbox`)، والمحادثة تُبَثّ عبر SSE.
- التراجع/الإعادة يعملان على إصدارات المشروع الحقيقية (`project_versions` + استعادة النسخة)، والنشر ينشئ رابطًا عامًا `/s/<slug>`.
- تعديلات القالب والأقسام تُرسل كطلبات محادثة حقيقية للذكاء الاصطناعي، وتُحدَّث حالة الواجهة (القالب النشط/الأقسام) بعد نجاح الطلب فقط.

## ملاحظات تشغيل

- يتطلب `forma/.env.local` (أو متغيرات بيئة Netlify) مفاتيح Supabase و`GEMINI_API_KEY`؛ النموذج الافتراضي `gemini-flash-latest` مع سلسلة بدائل تلقائية في `src/lib/ai/gemini.ts` إذا تأخر النموذج أو تعطّل.
- لتشغيل محلي إنتاجي: `npm run build` ثم `npm run start` من مجلد `forma/`.
- تفاصيل الاختبارات والحالة موثّقة في `forma/DEVELOPMENT_STATUS.md` القسم 13.
