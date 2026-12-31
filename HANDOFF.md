# HANDOFF — محكمة الصحاب (sahbak-court)

آخر تحديث: ٣١ ديسمبر ٢٠٢٦.

## الموقع والريبو
- الموقع الأساسي: https://sahbak-court.vercel.app/.
- المرآة الثانوية: https://202097.github.io/sahbak-court/.
- الريبو: `202097/sahbak-court` (public). Vercel ينشر تلقائيًا من `main`.
- ملف التطبيق المنشور: `index.html` (HTML+CSS+JS في ملف واحد). ارفع نفس الملف عبر GitHub ثم تحقق من commit والنسختين اللايف.
- `api/defense.js` و`api/trial.js`: Vercel Functions تستخدم `GEMINI_KEY` من إعدادات Vercel.
- `penalties.json` مرجع؛ قائمة العقوبات الفعلية موجودة داخل `index.html`.

## معاينات الروابط (Open Graph)
- `lib/og.js` طبقة مستقلة لجلب بيانات القضية من Supabase وتكوين العنوان والوصف، و`api/case-page.js` محول Vercel الذي يحقن الوسوم في HTML قبل إرساله. روابط القضايا التي يطلعها التطبيق تستخدم `SHARE_BASE` إلى المضيف الأساسي `https://sahbak-court.vercel.app/` بصيغة `/?c=<case-id>`؛ و`API_BASE` يرسل طلبات الوظائف من مرآة GitHub Pages إلى Vercel.
- صيغة القضية وهي مفتوحة: العنوان «{المتهم} متهم: {التهمة}»؛ الوصف «الشلة بتصوّت دلوقتي — مذنب ولا بريء؟ والعقوبة المقترحة {العقوبة}. ادخل صوتك قبل ما الحكم يطلع.» عند إغلاق القضية مع تصويت، العنوان يوضح النتيجة والوصف «شوف الحكم، واعمل قضية على صاحبك.» لو أغلقت بلا أصوات، نوضح أن الملف اتقفل لعدم كفاية الأدلة.
- في `vercel.json` استخدمنا `routes` صريحة لمساري `/` و`/c/:code` بدل `rewrites`: وجود `index.html` قد يجعل Vercel يقدم الملف الثابت قبل تطبيق rewrite. وظيفة المعاينة تقرأ `/index.html` ثم تحقن الوسوم في HTML الأولي.
- الصفحة الرئيسية لها معاينة عامة. صورة المعاينة PNG عامة بمقاس 1200×630؛ نص القضية يتغير حسب القضية، والصورة لا تحمل اسم المتهم. Snapchat ينشر UA للمعاينة ويذكر أن التخزين المؤقت 30 دقيقة، لكنه لا يحدد مقاس صورة؛ لذلك لا تغيّر المقاس دون اختبار.
- GitHub Pages مرآة ثابتة، ومعاينتها تبقى عامة. لا يمكنها تكوين بيانات قضية من قاعدة البيانات في HTML الأولي دون وظيفة على الحافة. توجيه روابط القضايا على Vercel الأساسي يحافظ على المعاينة الخاصة.
- لو انتقلت الاستضافة إلى Cloudflare Pages، انقل محول الطلب فقط إلى Pages Function على `/` (والمسار عند الحاجة)، واترك تكوين النص والبيانات في `lib/og.js` مستقلًا. الوظيفة تقرأ ملف التطبيق عبر `env.ASSETS.fetch()`، وتحقن `og:title`, `og:description`, `og:url`, و`og:image` في `<head>` باستخدام HTMLRewriter قبل إعادة الاستجابة. اضبط الأصل العام إلى دومين Cloudflare، وحدّث `SITE_ORIGIN` و`API_BASE` و`SHARE_BASE` إلى الدومين الجديد؛ أبقِ الروابط ذات `?c=` على نفس صيغة التطبيق. أنشئ `_routes.json` ليستدعي الوظائف لمسارات المعاينة فقط ويستثني الأصول الثابتة لتجنب استدعاء Function لكل صورة وملف.
- المراجع الرسمية: https://developers.snap.com/robots ، https://developers.cloudflare.com/pages/functions/get-started/ ، https://developers.cloudflare.com/pages/functions/routing/ ، https://developers.cloudflare.com/pages/functions/api-reference/ ، https://developers.cloudflare.com/workers/runtime-apis/html-rewriter/ .

## إزاي تخلّي المظاريف هي الافتراضية بدل العجلة
في `index.html` (حوالي سطر ١٣٢٣):

```js
var PEN_MODE='envelopes';   /* 'wheel' أو 'envelopes' — غيّرها من هنا أو من اللينك ?pen=envelopes */
```

- الافتراضي المنشور هو المظاريف. كود العجلة محفوظ كما طلب بودا، ولا تغيّره إلا بطلب منفصل.
- للتجربة السريعة: افتح `?pen=envelopes` أو `?pen=wheel`؛ قيمة اللينك تتغلب على الافتراضي.
- كود العجلة ما زال موجودًا؛ التغيير اقتصر على جعل المظاريف هي الوضع الافتراضي.
- تم نشر المظاريف بعد موافقة بودا وطلبه النشر.

## مفتاح صفحة الإدارة
- الصفحة مخفية على `?admin=1`، فيها خانة «المفتاح» (`#adminToken`).
- المفتاح مش في الكود: RPC `admin_list` بيتحقق منه ضد صف واحد في جدول `public.admin_secret` (`id=1`, عمود `token`).
- تغييره: Supabase → Table Editor → `admin_secret` → عدّل `token`، أو SQL: `update public.admin_secret set token='الجديد' where id=1;`
- المتصفح بيفتكر المفتاح القديم في localStorage باسم `sb_admin` — لازم يتدخّل الجديد بعد التغيير.
- الجدول مش مقروء بالمفتاح العام (الصلاحيات على service_role/postgres بس)، فالمفتاح مش بيتسرّب من المتصفح.

## الداتابيز (Supabase)
مشروع: `wehjuasiqbesrnnvlbjx`. المفتاح العام (anon) مدموج جوّه `index.html` في `var KEY='...'` و`var SB='...'`.

الجداول المهمة:
- `cases` — القضية: `id`, `num`, `accused`, `accused_name`, `creator_name`, `charge`, `penalty`, `penalty_brand`, `status` (live/closed/pending), `group_code`, `room_id`, `happened_at`, `place`, `witness`, `closes_at`, `created_at`, `payment_claimed`, `payment_verified`, `txref`, `executed`, `receipt_url`, `exec_video_url`.
- `votes` — التصويت: `case_id`, `voter`, `voter_name`, `vote`. الـupsert على `(case_id, voter)`.
- `rooms` — قاعات الشلة: كود القاعة `code` وبيانات صاحبها.
- `admin_secret` — مفتاح الإدارة (صف واحد).

RPCs: `admin_list`, `close_case`, `mark_executed`, `set_defence`, `set_exec_video`.
Storage: bucket `receipts` (public — صور التحويل)، bucket `exec` (public — فيديو التنفيذ).

قواعد الشغل على الداتابيز: ممنوع تختبر على الداتابيز الحقيقية. لو عملت قضية تيست امسحها بعدها بقى (`delete from votes where case_id='...'; delete from cases where id='...';` من SQL Editor) وقول عدد الصفوف اللي اتشالت.

## القواعد الثابتة من بودا
- الجلسة ٥ دقايق، أو أول ما ٥ يصوّتوا — الأقرب.
- الحكم بالأغلبية؛ التعادل = «تعادل — المحكمة قررت الإدانة»؛ صفر أصوات = «الملف اتقفل — مفيش أدلة كافية».
- النقاط: إدانة = ١٠، عائد (سابقة) = ٢٠. الترتيب في كارت «ترتيب الشلة».
- رسوم المحضر: ١ جنيه، بتتحصّل بعد كشف العقوبة، على «شباك المحضر». ممنوع «ادفع/اشترك/ترقية».
- رقم الدفع: 01099843922 — نهائي، متغيّرش ومتسألش تاني.
- ممنوع أي اسم/رقم/إيميل حقيقي لبودا في الكود أو الصفحة المنشورة أو الداتابيز. أسماء الديمو وهمية.
- أزرار بكلمة واحدة، وأي تفصيلة (١ جنيه، ٢٤ ساعة) في سطر صغير برّه الزرار.
- بودا بيراجع بالتجربة على موبايله، وبيغيّر رأيه بسرعة — اعتبر آخر رسالة هي الصح.

## اللي لسه محتاج تجربة من موبايل بودا
1. **رفع فيديو التنفيذ الحقيقي**: اختيار فيديو من الكاميرا/الاستوديو على آيفون وأندرويد ورفعه (bucket `exec`). مش بيتجرب من الديسكتوب.
2. **لينك «ابعت للجنة» من سفاري آيفون**: إن `wa.me` بيفتح واتساب صح مع النص، وإن زرار النسخ بيشتغل.

## الديمو للتجربة السريعة
`?mock=1&demo=<home|create|pay|code|open|case|voted|verdict|tie|closed|exec|overdue|roomsetup|room|roomempty|record|cardpng|film>` و`&pen=envelopes`.

ملاحظة: `demo=case` و`demo=open` بينتهوا على شاشة الحكم لأن القضية في الديمو مقفولة — عشان تصوّر شاشة التصويت بزرار «دفاع المتهم» اعمل قضية حقيقية من الفورم وسيبها مفتوحة.
