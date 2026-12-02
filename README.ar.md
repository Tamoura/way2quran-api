<div dir="rtl">

# الواجهة البرمجية العامة للطريق إلى القرآن

[English](README.md)

أضف تلاوات القرآن الكريم إلى موقعك أو تطبيقك. **الواجهة البرمجية العامة للطريق إلى القرآن** مجانية وللقراءة فقط، ولا تحتاج إلى تسجيل، والمفتاح اختياري: يمنحك حصة يومية خاصة بك ويتيح لك الإبلاغ عن التشغيل. تمنحك فهرس القراء والقراءات والروايات والسور في موقع [الطريق إلى القرآن](https://way2quran.com)، ورابط تشغيل ونص إشارة لصوت كل سورة.

يضم هذا المستودع ما تحتاجه للبدء:

| المسار | المحتوى |
|--------|---------|
| [`openapi.json`](openapi.json) | نسخة من ملف OpenAPI 3.1 المنشور. حدّثها بالأمر `npm run sync-spec`. |
| [`clients/javascript/way2quran.mjs`](clients/javascript/way2quran.mjs) | عميل صغير بلغة JavaScript (وحدة ES) بلا أي اعتماديات، يعمل في المتصفح وفي Node 18 فما بعد. |
| [`examples/`](examples) | أمثلة جاهزة للتشغيل بـ curl وJavaScript (المتصفح وNode) وPython. |

- **الدليل:** https://way2quran.com/ar/developers
- **شروط الاستخدام:** https://way2quran.com/ar/api-terms
- **ملف المواصفات (المنشور):** https://way2quran.com/api/public/v1/openapi.json

## لماذا هذه الواجهة

يستضيف الطريق إلى القرآن تلاوات لقراء من أنحاء العالم الإسلامي. ويرغب مطورون كثيرون في إضافة التلاوة إلى تطبيق للصلاة أو موقع تعليمي أو شاشة في مسجد، لكن استضافة آلاف الساعات من الصوت مكلفة ويصعب ضبطها. تتيح لك هذه الواجهة معرفة ما لدينا وتشغيله من خادم الوسائط لدينا، بشرط أن تذكر المصدر وأن تشغّل الصوت من عندنا.

| بصفتي... | أريد أن... | حتى... |
|----------|-----------|--------|
| مطور تطبيقات | أبحث عن القراء بالاسم العربي أو الإنجليزي | يجد المستخدم القارئ الذي يعرفه |
| مطور تطبيقات | أعرض تسجيلات القارئ والسور المتوفرة في كل تسجيل | لا أعرض إلا السور التي يمكن تشغيلها فعلاً |
| مطور مواقع | أحصل على رابط التشغيل والإشارة لسورة واحدة | أشغّلها في عنصر `<audio>` وأذكر المصدر بالشكل الصحيح |
| مستخدم للبيانات | أتصفح كل القراء صفحةً صفحة | أبني فهرسي الخاص أو قائمة اختيار |
| مطور تطبيق كثير الطلبات | أرسل مفتاح API | يحصل تطبيقي على حصة يومية خاصة به بدل مشاركة 1000 طلب لكل عنوان IP |
| مطور تطبيق فيه مشغّل | أبلغ عن التشغيل أثناء تشغيل الصوت | يُحتسب المستمعون في تطبيقي في الطريق إلى القرآن كمستمعي الموقع |

## كيف تترابط الأجزاء

```mermaid
graph TD
  dev["تطبيقك أو موقعك"]
  api["الواجهة البرمجية العامة<br/>way2quran.com/api/public/v1<br/>JSON للقراءة فقط"]
  media["خادم الوسائط<br/>media.way2quran.com<br/>ملفات MP3"]
  site["way2quran.com<br/>صفحات القراء (روابط الإشارة)"]
  user["مستخدموك"]

  dev -- "طلبات GET للقراء والسور وروابط الصوت<br/>(X-API-Key اختياري)" --> api
  dev -. "POST /plays/heartbeat كل 30 ثانية<br/>أثناء التشغيل (يتطلب مفتاحاً)" .-> api
  user -- "تشغيل الصوت" --> media
  user -- "فتح رابط الإشارة" --> site
  dev -- "يعرض المشغّل والإشارة" --> user
```

يقرأ تطبيقك البيانات من الواجهة. أما الصوت نفسه فيُشغَّل دائماً من `media.way2quran.com`، وتشير الإشارة إلى صفحة القارئ في `way2quran.com`. ومع المفتاح يمكن لمشغّلك أيضاً الإبلاغ عن التشغيل (الخط المتقطع).

## البدء السريع

العنوان الأساسي:

```
https://way2quran.com/api/public/v1
```

1. **ابحث عن قارئ:** `GET /reciters?q=الحصري` (أو `Husary` أو `Hussary` أو `El-Hosary`)، أو تصفّح `GET /reciters` صفحةً صفحة.
2. **اعرض تسجيلات القارئ:** `GET /reciters/{slug}` يذكر كل تسجيل والسور المتوفرة فيه.
3. **احصل على رابط الصوت:** `GET /audio/{reciterSlug}/{recitationSlug}/{surah}`، ثم شغّل `data.url` واعرض `data.credit`.

```mermaid
sequenceDiagram
  autonumber
  participant App as تطبيقك
  participant API as الواجهة البرمجية
  participant Media as media.way2quran.com
  actor User as المستخدم

  App->>API: GET /reciters?q=hosary
  API-->>App: 200 data + pagination
  App->>API: GET /reciters/mahmoud-khalil-al-hosary
  API-->>App: 200 recitations (slug, style, surahs)
  Note over App: اختر تسجيلاً (رواية + أسلوب) وسورة متوفرة فيه
  App->>API: GET /audio/mahmoud-khalil-al-hosary/hafs-an-asim/112?style=mujawwad
  API-->>App: 200 url, style, timingsUrl, credit
  App->>User: اعرض المشغّل والإشارة (النص مع الرابط)
  User->>Media: تشغيل data.url
  Media-->>User: audio/mpeg
```

</div>

```bash
curl "https://way2quran.com/api/public/v1/reciters?q=hosary"
curl "https://way2quran.com/api/public/v1/reciters/mahmoud-khalil-al-hosary"
curl "https://way2quran.com/api/public/v1/audio/mahmoud-khalil-al-hosary/hafs-an-asim/112?style=mujawwad"
```

```json
{
  "status": "success",
  "data": {
    "url": "https://media.way2quran.com/mahmoud-khalil-al-hosary-(mujawad)/hafs-an-asim/112.mp3",
    "style": "mujawwad",
    "timingsUrl": null,
    "credit": {
      "text": "Mahmoud Khalil Al Hosary — Way2Quran",
      "url": "https://way2quran.com/ar/reciters/mahmoud-khalil-al-hosary"
    }
  }
}
```

<div dir="rtl">

استخدم الرابط كما تُرجعه الواجهة تماماً، ولا تُركّب روابط الصوت بنفسك.

## الأساسيات

- جميع مسارات القراءة طلبات `GET` وتُرجع JSON. وتعمل كذلك `HEAD` و`OPTIONS`. والمسار الوحيد للكتابة هو `POST /plays/heartbeat` لأصحاب المفاتيح (راجع [الإبلاغ عن التشغيل](#الإبلاغ-عن-التشغيل)).
- النجاح: `{ "status": "success", "data": … }`. والقوائم المقسّمة إلى صفحات تضيف `"pagination"`.
- يمكن لأي موقع استدعاء الواجهة من المتصفح (CORS مفتوح لكل المصادر، ويُسمح بالترويستين `X-API-Key` و`Content-Type`). لا تُرسَل ملفات تعريف الارتباط ولا تلزم.
- المعرّفات (slug) بحروف لاتينية صغيرة: حروف وأرقام وشرطات وفواصل علوية وأقواس. والسور مرقّمة من 1 إلى 114.
- **لا يهم حجم حروف المعرّفات، والمعرّف المكتوب بحروف كبيرة يُحوَّل بالرمز 301.** راجع [المعرّفات المكتوبة بحروف كبيرة](#المعرّفات-المكتوبة-بحروف-كبيرة).
- لكل عنصر اسم عربي (`nameAr`) واسم إنجليزي (`nameEn`). ويشير `pageUrl` إلى صفحة العنصر في way2quran.com.
- قد يكون `photoUrl` فارغاً (`null`) أو صورة بديلة، وقد يكون `countryCode` (ISO 3166-1، مثل `EG`) فارغاً.
- **الإصدار v1 ثابت:** قد نضيف حقولاً، لكننا لن نغيّر اسم أي حقل ولن نحذفه. تجاهل الحقول التي لا تعرفها.

## المسارات

جميع المسارات نسبةً إلى العنوان الأساسي. ولكل الحقول راجع [`openapi.json`](openapi.json).

| الطلب والمسار | المعاملات | ما يُرجعه |
|---------------|-----------|-----------|
| `GET /` | لا يوجد | فهرس الواجهة: مساراتها وروابط الدليل. |
| `GET /reciters` | `page` (من 1، الافتراضي 1)، `pageSize` (من 1 إلى 100، الافتراضي 20)، `q` (جزء من الاسم بالعربية أو الإنجليزية، حتى 100 حرف) | القراء بالترتيب الذي يعرضه الموقع، مع `pagination`. راجع [البحث](#البحث-q) لمعرفة كيف يطابق `q`. |
| `GET /reciters/{slug}` | `slug` من `/reciters` | قارئ واحد مع كل تسجيلاته (`slug` و`nameAr` و`nameEn` و`style` و`surahs`). |
| `GET /recitations` | لا يوجد | القراءات التي لدى قارئ واحد على الأقل. ونوعها (`type`) واحد من: `riwaya` أو `qiraa` أو `tariq` أو `jam`. |
| `GET /surahs` | لا يوجد | السور الـ114 بالترتيب، مع عدد آياتها (`verseCount`) وأول صفحة لها في مصحف المدينة (`page`). |
| `GET /audio/{reciterSlug}/{recitationSlug}/{surah}` | `surah` من 1 إلى 114؛ و`style` اختياري | رابط الصوت (`url`)، وأسلوب التسجيل المُرسَل (`style`)، ورابط توقيتات الآيات (`timingsUrl`، فارغ حالياً)، ونص الإشارة (`credit`). |
| `POST /plays/heartbeat` | محتوى JSON؛ والترويسة `X-API-Key` مطلوبة | الرمز `204` بلا محتوى. يبلغ عن تشغيل فعلي؛ راجع [الإبلاغ عن التشغيل](#الإبلاغ-عن-التشغيل). |
| `GET /openapi.json` | لا يوجد | ملف OpenAPI 3.1. افتحه في Swagger أو Postman أو في مولّد الشيفرة. |

### البحث (`q`)

يطابق `q` جزءاً من الاسم بالعربية أو الإنجليزية، كما في بحث الموقع:

- يتجاهل التشكيل والمسافات وأشكال الألف.
- تتطابق الكتابات اللاتينية الشائعة للاسم الواحد: `o` و`u`، و`i` و`e` و`y`، والحروف المضاعفة، و`al-` و`el-` سواء كُتبت أم حُذفت. فالبحث بـ `Husary` أو `Hussary` أو `Hosary` أو `El-Hosary` يجد محمود خليل الحصري.
- المطابقة بالعربية كما هي: `q=الحصري` يجد القراء أنفسهم.

### المعرّفات المكتوبة بحروف كبيرة

المعرّفات المعتمدة بحروف صغيرة، لكن المعرّف يعمل بأي حجم للحروف. في `/reciters/{slug}` و`/audio/{reciterSlug}/{recitationSlug}/{surah}` يُجاب المعرّف المكتوب بحروف كبيرة بالرمز **301**، وفي الترويسة `Location` المسار نفسه بحروف صغيرة. ويُحفظ نص الاستعلام، ويُخزَّن التحويل مؤقتاً (`Cache-Control: public, max-age=600`)، وCORS فيه مفتوح، فتتبعه المتصفحات أيضاً.

</div>

```bash
curl -sI "https://way2quran.com/api/public/v1/reciters/Mahmoud-Khalil-Al-Hosary?x=1"
# HTTP/2 301
# location: /api/public/v1/reciters/mahmoud-khalil-al-hosary?x=1
# cache-control: public, max-age=600
# access-control-allow-origin: *
```

<div dir="rtl">

يتبع `fetch` والمتصفحات ومعظم مكتبات HTTP التحويل تلقائياً. ومع curl أضف `-L`. وإن كان عميلك لا يتبع التحويلات فحوّل المعرّف إلى حروف صغيرة بنفسك. واحفظ المعرّف بحروف صغيرة واربط به. أما المعرّف غير الصالح بأي حجم للحروف (مثل معرّف فيه مسافة) فيُرجع `400` كما هو.

```mermaid
flowchart LR
  Q["GET /reciters/Mahmoud-Khalil-Al-Hosary"] --> V{"معرّف صالح<br/>بأي حجم للحروف؟"}
  V -- لا --> E400["400 fail"]
  V -- "نعم، فيه حروف كبيرة" --> R301["301<br/>Location: /reciters/mahmoud-khalil-al-hosary"]
  R301 --> Q2["GET /reciters/mahmoud-khalil-al-hosary"]
  V -- "نعم، بحروف صغيرة" --> OK["200 success"]
  Q2 --> OK
```

### الصفحات

يُرجع `/reciters` صفحة واحدة في كل مرة:

</div>

```json
"pagination": { "currentPage": 1, "pageSize": 100, "totalItems": 1322, "totalPages": 14 }
```

<div dir="rtl">

اطلب `page=1` ثم `page=2` وهكذا حتى يبلغ `currentPage` قيمة `totalPages`. ومع `pageSize=100` تحتاج القائمة الكاملة إلى نحو 14 طلباً. خزّنها مؤقتاً عندك، فهي قلّما تتغير.

```mermaid
flowchart TD
  A["page = 1"] --> B["GET /reciters?page=page&pageSize=100"]
  B --> C{"الحالة 200 و status = success؟"}
  C -- لا --> E["توقف: اعرض الرسالة و requestId<br/>(429: انتظر ثواني RateLimit-Reset)"]
  C -- نعم --> D["استخدم data[]"]
  D --> F{"page >= totalPages؟"}
  F -- نعم --> G["انتهى"]
  F -- لا --> H["page = page + 1"] --> B
```

## أكثر من تسجيل للرواية نفسها (`style`)

قد يكون للقارئ أكثر من تسجيل للرواية نفسها. مثلاً لمحمود خليل الحصري تسجيلات لحفص عن عاصم مرتّلة (`murattal`) ومجوّدة (`mujawwad`) وتعليمية (`moaallam`)، وروايات أخرى بلا أسلوب.

- يذكر `/reciters/{slug}` كل تسجيل على حدة مع أسلوبه (`style`). ويكون `style` فارغاً (`null`) للتسجيل الذي بلا أسلوب.
- للحصول على تسجيل بعينه أضف `?style=` إلى طلب الصوت: `?style=mujawwad`، أو `?style=none` للتسجيل الذي بلا أسلوب.
- بدون `style` تحصل على أول تسجيل فيه السورة، كما في الموقع. ويخبرك الحقل `style` في الرد بالتسجيل الذي حصلت عليه.

## الأخطاء

تحافظ الأخطاء على الشكل نفسه، مع رسالة (`message`) يمكنك عرضها ومعرّف (`requestId`) تذكره إن أبلغت عن مشكلة.

</div>

```json
{
  "status": "fail",
  "requestId": "09d4a363-a4ab-4170-bf16-0dc469069405",
  "message": "surah must be an integer from 1 to 114"
}
```

<div dir="rtl">

| الحالة | المعنى | ماذا تفعل |
|--------|--------|-----------|
| 301 | ليس خطأً: معرّف مكتوب بحروف كبيرة. وفي `Location` الرابط بحروف صغيرة. | اتبعه (`curl -L`)، أو أرسل المعرّفات بحروف صغيرة. |
| 400 | معامل غير صالح، مثل رقم سورة خارج 1–114 أو معرّف فيه رموز غير الحروف والأرقام والشرطات والفواصل العلوية والأقواس. وفي `/plays/heartbeat`: محتوى غير صالح أو قارئ أو رواية أو سورة غير معروفة. | صحّح الطلب، ولا تكرره كما هو. |
| 401 | مفتاح API خاطئ أو ملغى (`Invalid API key`)، أو `/plays/heartbeat` بلا مفتاح. | صحّح المفتاح أو احذفه. ولا يعود المفتاح الخاطئ إلى الحصة المجانية أبداً. |
| 404 | لا يوجد هذا القارئ أو الرواية أو صوت السورة أو المسار، ومن ذلك أسلوب (`style`) ليس لدى القارئ. | راجع `/reciters/{slug}` لمعرفة المتوفر. |
| 409 | في `/plays/heartbeat`: معرّف الجلسة (`sessionId`) هذا يخص مفتاحاً آخر. | أنشئ UUID جديداً لكل تشغيل. |
| 429 | استهلكت حصة اليوم. وفي `/plays/heartbeat`: أكثر من 600 نبضة في الدقيقة، أو أكثر من 1,000 تشغيل في الوقت نفسه لمفتاحك. | انتظر عدد الثواني في `RateLimit-Reset`. وللتشغيل أرسل نبضات أقل (نبضة واحدة لكل تشغيل كل 30 ثانية). |
| 503 | الواجهة متوقفة للصيانة. | أعد المحاولة لاحقاً. |

تحقق دائماً من رمز الحالة ومن أن `status` يساوي `"success"`. وقد يرد وسيط الشبكة بصفحة ليست JSON، فتعامل مع ذلك أيضاً. وكل أمثلة هذا المستودع تفعل ذلك.

## الحدود والتخزين المؤقت

- بدون مفتاح يمكنك إجراء **1000 طلب يومياً من كل عنوان IP**.
- مع [مفتاح API](#مفاتيح-api) تكون لمفتاحك حصته اليومية الخاصة: **10,000 طلب يومياً** في البداية، وأكثر عند الطلب.
- تُخزَّن الردود مؤقتاً **10 دقائق**. والرد المخزَّن لا يُحتسب من حصتك، وقد تكون ترويسات RateLimit فيه من النسخة المخزّنة.
- خزّن ما تستطيع من جهتك أيضاً: قائمتا القراء والسور قلّما تتغيّران.
- قد نقيّد أو نحظر أي استخدام يضر بالخدمة أو يخالف الشروط.

| الترويسة | المعنى |
|----------|--------|
| `RateLimit-Limit` | حصتك اليومية: حصة مفتاحك إن أرسلته. |
| `RateLimit-Remaining` | الطلبات المتبقية اليوم. |
| `RateLimit-Reset` | الثواني المتبقية حتى تتجدد الحصة. |

## مفاتيح API

لا تحتاج إلى مفتاح لاستخدام الواجهة. يمنحك المفتاح حصتك اليومية الخاصة (10,000 طلب يومياً في البداية، وأكثر عند الطلب)، ويجعل التشغيل في تطبيقك يُحتسب استماعاً في الطريق إلى القرآن (راجع [الإبلاغ عن التشغيل](#الإبلاغ-عن-التشغيل)).

**احصل على مفتاح:** يُنشئ فريق الطريق إلى القرآن المفاتيح عند الطلب. [تواصل معنا](https://way2quran.com/ar/contact-us) وأخبرنا باسم تطبيقك أو موقعك وما يفعله وعدد الطلبات اليومية المتوقع تقريباً.

**استخدمه:**

- أرسله في الترويسة `X-API-Key` مع كل طلب، **ولا تضعه في الرابط أبداً** (فالروابط تُحفظ في السجلات وسجل التصفح وترويسة المُحيل).
- مع المفتاح تعرض ترويسات `RateLimit-*` حصة مفتاحك لا حصة عنوان IP.
- المفتاح الخاطئ أو الملغى يُرجع **401** `{"status":"fail","message":"Invalid API key"}`، **ولا يعود** إلى الحصة المجانية: صحّح المفتاح أو احذف الترويسة.
- أبقِ المفتاح خارج مستودع الشيفرة: اقرأه من متغير بيئة أو من مخزن للأسرار. والمفتاح المضمَّن في صفحة ويب أو تطبيق يستطيع أي أحد قراءته؛ فإن انكشف مفتاحك فتواصل معنا لنعطيك مفتاحاً جديداً.

</div>

```bash
curl -H "X-API-Key: $W2Q_API_KEY" "https://way2quran.com/api/public/v1/reciters?q=hosary"
```

```js
import { createClient } from "./clients/javascript/way2quran.mjs";
const api = createClient({ apiKey: process.env.W2Q_API_KEY });
const { data } = await api.listReciters({ q: "hosary" });
```

<div dir="rtl">

```mermaid
flowchart TD
  A["الطلب"] --> K{"ترويسة X-API-Key؟"}
  K -- لا --> IP["الحصة المجانية<br/>1000 طلب يومياً لكل عنوان IP"]
  K -- نعم --> V{"المفتاح صحيح<br/>وفعّال؟"}
  V -- لا --> E["401 Invalid API key<br/>(بلا عودة إلى الحصة المجانية)"]
  V -- نعم --> KEY["حصة مفتاحك<br/>10,000 طلب يومياً في البداية<br/>وتعرضها RateLimit-*"]
  IP --> L{"بقي من الحصة؟"}
  KEY --> L
  L -- نعم --> OK["200 success"]
  L -- لا --> T["429: انتظر ثواني RateLimit-Reset"]
```

## الإبلاغ عن التشغيل

إن كنت تشغّل صوتنا فأخبرنا أثناء التشغيل، ليُحتسب المستمعون في تطبيقك في الطريق إلى القرآن (في «يستمعون الآن» وفي مجموع الاستماع لكل قارئ). يتطلب ذلك مفتاحاً. ولا تُحتسب النبضات من حصة الطلبات اليومية.

1. عند بدء التشغيل أنشئ معرّف جلسة جديداً `sessionId` (معرّف UUID، مثل `crypto.randomUUID()`)، واستخدمه في كل نبضات هذا التشغيل.
2. **كل 30 ثانية** أثناء التشغيل أرسل `POST /api/public/v1/plays/heartbeat` مع مفتاحك.
3. **توقف عن الإرسال** عند إيقاف التشغيل مؤقتاً أو انتهائه.

المحتوى (JSON):

| الحقل | النوع | مطلوب | المعنى |
|-------|-------|-------|--------|
| `sessionId` | نص (UUID) | نعم | معرّف UUID جديد لكل تشغيل. |
| `reciterSlug` | نص | نعم | كما في `/audio/...`. |
| `recitationSlug` | نص | نعم | كما في `/audio/...`. |
| `surah` | عدد صحيح من 1 إلى 114 | نعم | السورة التي تُشغَّل. |
| `positionSec` | عدد ≥ 0 | لا | موضع التشغيل في المقطع بالثواني. |
| `playedSec` | عدد ≥ 0 | لا | الثواني التي شُغّلت فعلاً حتى الآن في هذا التشغيل (دون فترات الإيقاف المؤقت). |

النبضة المحتسبة تُرجع **204** بلا محتوى. والحدود لكل مفتاح: **600 نبضة في الدقيقة** و**1,000 تشغيل في الوقت نفسه** (وما زاد على أيهما يُرجع 429). والأخطاء: 400 لمحتوى غير صالح أو قارئ أو رواية أو سورة غير معروفة؛ و401 بلا مفتاح أو بمفتاح خاطئ؛ و409 إن كان `sessionId` يخص مفتاحاً آخر.

</div>

```bash
curl -i -X POST "https://way2quran.com/api/public/v1/plays/heartbeat" \
  -H "X-API-Key: $W2Q_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"sessionId":"6f1c2a9e-3b7d-4c51-9a0e-1d2b3c4d5e6f","reciterSlug":"mahmoud-khalil-al-hosary","recitationSlug":"hafs-an-asim","surah":1,"positionSec":30,"playedSec":30}'
# HTTP/2 204
```

<div dir="rtl">

وفي المتصفح تتولى الدالة `reportPlays()` في العميل كل ذلك لعنصر `<audio>`:

</div>

```js
import { reportPlays } from "./clients/javascript/way2quran.mjs";

const audio = document.querySelector("audio");
const stop = reportPlays(audio, {
  apiKey: "YOUR_KEY",
  reciterSlug: "mahmoud-khalil-al-hosary",
  recitationSlug: "hafs-an-asim",
  surah: 1,
  onError: (err) => console.warn("play report failed", err.status, err.message),
});
// Before you play another surah: stop(), then call reportPlays() again.
```

<div dir="rtl">

```mermaid
sequenceDiagram
  autonumber
  actor User as المستخدم
  participant Player as مشغّلك
  participant API as /plays/heartbeat
  User->>Player: تشغيل
  Note over Player: sessionId = crypto.randomUUID()
  Player->>API: POST نبضة (X-API-Key و sessionId و playedSec 0)
  API-->>Player: 204
  loop كل 30 ثانية أثناء التشغيل
    Player->>API: POST نبضة (sessionId نفسه و positionSec و playedSec)
    API-->>Player: 204
  end
  User->>Player: إيقاف مؤقت
  Note over Player: لا نبضات أثناء الإيقاف
  User->>Player: استئناف
  Player->>API: POST نبضة (sessionId نفسه)
  Note over Player: عند الانتهاء: توقف، والتشغيل التالي بمعرّف جديد
```

## الإشارة والشروط

استخدامك للواجهة البرمجية أو للصوت يعني موافقتك على [شروط الاستخدام](https://way2quran.com/ar/api-terms). وباختصار:

1. **اعرض الإشارة.** أينما شغّلت صوتنا أو عرضت بياناتنا، اعرض الإشارة في مكان يراه المستخدم، مع رابط إلى صفحة القارئ في way2quran.com. ويعطيك كل رد صوتي النص والرابط المطلوبين: اجعل `data.credit.text` نص الرابط و`data.credit.url` عنوانه، مثل:

</div>

```html
<a href="https://way2quran.com/ar/reciters/mahmoud-khalil-al-hosary">Mahmoud Khalil Al Hosary — Way2Quran</a>
```

<div dir="rtl">

2. **شغّل أو اربط فقط.** شغّل الصوت من `media.way2quran.com` فقط.
3. **لا تنسخ الصوت ولا تُعِد استضافته ولا توزيعه.** لا تنزّل الملفات لحفظها أو مشاركتها، ولا تضعها على خوادمك أو أي خدمة أخرى، ولا تبعها، ولا تعدّل أي تلاوة (لا قصّ ولا مزج ولا موسيقى ولا إعلانات داخلها).
4. **احترم القرآن الكريم.** لا تستخدم التلاوات أو البيانات في سياق غير لائق أو مضلل، أو بطريقة توحي بأن الطريق إلى القرآن أو أحد القراء يؤيد منتجك.

صفحة الشروط هي المرجع. وإن اختلف هذا الملخص عنها فالعبرة بالشروط.

## عميل JavaScript

الملف [`clients/javascript/way2quran.mjs`](clients/javascript/way2quran.mjs) ملف واحد بلا اعتماديات. انسخه إلى مشروعك أو استورده من هذا المستودع. يتضمن الدوال: `listReciters` و`allReciters` و`getReciter` و`listRecitations` و`listSurahs` و`getAudio`. ويقبل `createClient({ apiKey })` مفتاحاً يرسله في الترويسة `X-API-Key`، وتبلغ `reportPlays(audio, { apiKey, reciterSlug, recitationSlug, surah })` عن تشغيل عنصر `<audio>`: نبضة عند التشغيل ثم كل 30 ثانية، وتتوقف عند الإيقاف والانتهاء، وتُرجع دالة `stop()`. ويتبع العميل التحويلات، فيعمل المعرّف المكتوب بحروف كبيرة. وعند أي فشل يرمي خطأ من النوع `Way2QuranError` يحمل `status` و`message` و`requestId` و`retryAfter`. التفاصيل والمثال في [README.md](README.md#javascript-client).

## الأمثلة

| المثال | التشغيل | ما يوضحه |
|--------|---------|----------|
| [`examples/curl.sh`](examples/curl.sh) | `bash examples/curl.sh hosary 1` (يحتاج `jq`)؛ ومع مفتاح: `W2Q_API_KEY=... bash examples/curl.sh hosary 1` | البدء السريع، والتسجيلات وأساليبها، والإشارة، وخطأ مقصود، وترويسة المفتاح |
| [`examples/javascript/browser-player.html`](examples/javascript/browser-player.html) | افتح الملف في المتصفح؛ وللإبلاغ عن التشغيل شغّل خادماً للمستودع (`python3 -m http.server 3100`) وافتح `http://localhost:3100/examples/javascript/browser-player.html` | البحث (بالصفحات)، واختيار التسجيل والسورة، والتشغيل، وعرض الإشارة؛ ومع مفتاح: الإبلاغ عن التشغيل بالدالة `reportPlays()` |
| [`examples/javascript/node-list-reciters.mjs`](examples/javascript/node-list-reciters.mjs) | `node examples/javascript/node-list-reciters.mjs`؛ ومع مفتاح: `W2Q_API_KEY=... node ...` | تصفّح كل القراء بالعميل، مع مفتاح اختياري |
| [`examples/python/list_reciters.py`](examples/python/list_reciters.py) | `python examples/python/list_reciters.py` | تصفّح كل القراء بمكتبة `requests` |
| [`examples/python/play_surah_url.py`](examples/python/play_surah_url.py) | `python examples/python/play_surah_url.py abdul-basit-abdul-samad 36 mujawwad` | رابط تشغيل سورة واحدة وأسلوبها وإشارتها |

## الإبلاغ عن مشكلة

[افتح بلاغاً (issue)](../../issues/new/choose) في هذا المستودع. وعند خطأ في الواجهة اذكر عنوان الطلب ورمز الحالة والرسالة (`message`) والمعرّف (`requestId`). ولا تنشر أي بيانات شخصية.

## الترخيص

الشيفرة في هذا المستودع (العميل والأمثلة والسكربتات) مرخّصة بـ[رخصة MIT](LICENSE). أما **الصوت والبيانات** التي تقدمها الواجهة فلا تشملها رخصة MIT، وتخضع [لشروط استخدام الواجهة البرمجية](https://way2quran.com/ar/api-terms). راجع ملف [NOTICE](NOTICE).

</div>
