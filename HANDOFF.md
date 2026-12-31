# HANDOFF — محكمة الصحاب (sahbak-court)

آخر تحديث: ٣١ ديسمبر ٢٠٢٦.

## الموقع والريبو
- الحي: https://sahbak-court.vercel.app/
- الريبو: `202097/sahbak-court` (public). Vercel بينشر أوتوماتيك من `main` بعد ~٣٠ ثانية.
- الملف الأساسي في الشغل: `master.html` (ملف واحد فيه HTML+CSS+JS). اللي بينشر هو نفسه بس باسم `index.html`:
  ارفع `master.html` → `index.html` عبر GitHub Contents API (GET sha ثم PUT base64)، وبعدها اتأكد بـcurl بـcache-buster.
- `api/defense.js` و`api/trial.js`: Vercel Functions بتستخدم `GEMINI_KEY` من إعدادات Vercel (المفتاح مش موجود في الكلاينت).
- `penalties.json` = قايمة العقوبات للمراجعة (٥٠ عادية + ٢٣ قاسية). الپول الفعلي مدموج جوّه `master.html`، فالملف ده مرجع مش مصدر تشغيل.

## إزاي تخلّي المظاريف هي الافتراضية بدل العجلة
في `master.html` (حوالي سطر ١٣٠٨):

```js
var PEN_MODE='wheel';   /* 'wheel' أو 'envelopes' — غيّرها من هنا أو من اللينك ?pen=envelopes */
```

- غيّر `'wheel'` لـ`'envelopes'` وادفع الملف. خلاص، المظاريف تبقى هي طريقة كشف العقوبة الوحيدة في الفلو الحقيقي.
- للتجربة السريعة من غير نشر: افتح `?pen=envelopes` (اللينك بيغلب الفلاج).
- بعد ما تتأكد إن المظاريف شغالة لايف: شيل كود العجلة نفسه — `#vwheelWrap` في `vVerdict` والدالة اللي بترسم العجلة، ومسار `PEN_MODE==='wheel'` في `paintVerdict`/`showPenalty`.
- ملاحظة من بودا: **متنزلش المظاريف لايف غير لما بودا يوافق على السكرين**.

## مفتاح صفحة الإدارة
- الصفحة مخفية على `?admin=1`، فيها خانة «المفتاح» (`#adminToken`).
- المفتاح مش في الكود: RPC `admin_list` بيتحقق منه ضد صف واحد في جدول `public.admin_secret` (`id=1`, عمود `token`).
- تغييره: Supabase → Table Editor → `admin_secret` → عدّل `token`، أو SQL: `update public.admin_secret set token='الجديد' where id=1;`
- المتصفح بيفتكر المفتاح القديم في localStorage باسم `sb_admin` — لازم يتدخّل الجديد بعد التغيير.
- الجدول مش مقروء بالمفتاح العام (الصلاحيات على service_role/postgres بس)، فالمفتاح مش بيتسرّب من المتصفح.

## الداتابيز (Supabase)
مشروع: `wehjuasiqbesrnnvlbjx`. المفتاح العام (anon) مدموج جوّه `master.html` في `var KEY='...'` و`var SB='...'`.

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
