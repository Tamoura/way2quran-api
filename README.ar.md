<div dir="rtl">

# الواجهة البرمجية العامة للطريق إلى القرآن

[English](README.md)

أضف تلاوات القرآن الكريم إلى موقعك أو تطبيقك. **الواجهة البرمجية العامة للطريق إلى القرآن** مجانية وللقراءة فقط، ولا تحتاج إلى تسجيل ولا إلى مفتاح. تمنحك فهرس القراء والقراءات والروايات والسور في موقع [الطريق إلى القرآن](https://way2quran.com)، ورابط تشغيل ونص إشارة لصوت كل سورة.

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

## كيف تترابط الأجزاء

```mermaid
graph TD
  dev["تطبيقك أو موقعك"]
  api["الواجهة البرمجية العامة<br/>way2quran.com/api/public/v1<br/>JSON للقراءة فقط"]
  media["خادم الوسائط<br/>media.way2quran.com<br/>ملفات MP3"]
  site["way2quran.com<br/>صفحات القراء (روابط الإشارة)"]
  user["مستخدموك"]

  dev -- "طلبات GET للقراء والسور وروابط الصوت" --> api
  user -- "تشغيل الصوت" --> media
  user -- "فتح رابط الإشارة" --> site
  dev -- "يعرض المشغّل والإشارة" --> user
```

يقرأ تطبيقك البيانات من الواجهة. أما الصوت نفسه فيُشغَّل دائماً من `media.way2quran.com`، وتشير الإشارة إلى صفحة القارئ في `way2quran.com`.

## البدء السريع

العنوان الأساسي:

```
https://way2quran.com/api/public/v1
```

1. **ابحث عن قارئ:** `GET /reciters?q=الحصري`، أو تصفّح `GET /reciters` صفحةً صفحة.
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

- جميع المسارات طلبات `GET` وتُرجع JSON. وتعمل كذلك `HEAD` و`OPTIONS`.
- النجاح: `{ "status": "success", "data": … }`. والقوائم المقسّمة إلى صفحات تضيف `"pagination"`.
- يمكن لأي موقع استدعاء الواجهة من المتصفح (CORS مفتوح لكل المصادر). لا تُرسَل ملفات تعريف الارتباط ولا بيانات الدخول ولا تلزم.
- المعرّفات (slug) بحروف لاتينية صغيرة: حروف وأرقام وشرطات وفواصل علوية وأقواس. والسور مرقّمة من 1 إلى 114.
- لكل عنصر اسم عربي (`nameAr`) واسم إنجليزي (`nameEn`). ويشير `pageUrl` إلى صفحة العنصر في way2quran.com.
- قد يكون `photoUrl` فارغاً (`null`) أو صورة بديلة، وقد يكون `countryCode` (ISO 3166-1، مثل `EG`) فارغاً.
- **الإصدار v1 ثابت:** قد نضيف حقولاً، لكننا لن نغيّر اسم أي حقل ولن نحذفه. تجاهل الحقول التي لا تعرفها.

## المسارات

جميع المسارات نسبةً إلى العنوان الأساسي. ولكل الحقول راجع [`openapi.json`](openapi.json).

| الطلب والمسار | المعاملات | ما يُرجعه |
|---------------|-----------|-----------|
| `GET /` | لا يوجد | فهرس الواجهة: مساراتها وروابط الدليل. |
| `GET /reciters` | `page` (من 1، الافتراضي 1)، `pageSize` (من 1 إلى 100، الافتراضي 20)، `q` (جزء من الاسم بالعربية أو الإنجليزية، حتى 100 حرف) | القراء بالترتيب الذي يعرضه الموقع، مع `pagination`. يتجاهل البحث التشكيل والمسافات وأشكال الألف، كما في بحث الموقع. |
| `GET /reciters/{slug}` | `slug` من `/reciters` | قارئ واحد مع كل تسجيلاته (`slug` و`nameAr` و`nameEn` و`style` و`surahs`). |
| `GET /recitations` | لا يوجد | القراءات التي لدى قارئ واحد على الأقل. ونوعها (`type`) واحد من: `riwaya` أو `qiraa` أو `tariq` أو `jam`. |
| `GET /surahs` | لا يوجد | السور الـ114 بالترتيب، مع عدد آياتها (`verseCount`) وأول صفحة لها في مصحف المدينة (`page`). |
| `GET /audio/{reciterSlug}/{recitationSlug}/{surah}` | `surah` من 1 إلى 114؛ و`style` اختياري | رابط الصوت (`url`)، وأسلوب التسجيل المُرسَل (`style`)، ورابط توقيتات الآيات (`timingsUrl`، فارغ حالياً)، ونص الإشارة (`credit`). |
| `GET /openapi.json` | لا يوجد | ملف OpenAPI 3.1. افتحه في Swagger أو Postman أو في مولّد الشيفرة. |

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
| 400 | معامل غير صالح، مثل رقم سورة خارج 1–114 أو معرّف بحروف كبيرة. | صحّح الطلب، ولا تكرره كما هو. |
| 404 | لا يوجد هذا القارئ أو الرواية أو صوت السورة أو المسار، ومن ذلك أسلوب (`style`) ليس لدى القارئ. | راجع `/reciters/{slug}` لمعرفة المتوفر. |
| 429 | استهلكت حصة اليوم. | انتظر عدد الثواني في `RateLimit-Reset`. |
| 503 | الواجهة متوقفة للصيانة. | أعد المحاولة لاحقاً. |

تحقق دائماً من رمز الحالة ومن أن `status` يساوي `"success"`. وقد يرد وسيط الشبكة بصفحة ليست JSON، فتعامل مع ذلك أيضاً. وكل أمثلة هذا المستودع تفعل ذلك.

## الحدود والتخزين المؤقت

- بدون مفتاح يمكنك إجراء **1000 طلب يومياً من كل عنوان IP**.
- تُخزَّن الردود مؤقتاً **10 دقائق**. والرد المخزَّن لا يُحتسب من حصتك، وقد تكون ترويسات RateLimit فيه من النسخة المخزّنة.
- خزّن ما تستطيع من جهتك أيضاً: قائمتا القراء والسور قلّما تتغيّران.
- **مفاتيح API قريباً:** مفاتيح مجانية بحدود يومية أعلى، تُرسَل في الترويسة `X-API-Key`. وحتى ذلك الحين لا يلزم أي مفتاح.
- قد نقيّد أو نحظر أي استخدام يضر بالخدمة أو يخالف الشروط.

| الترويسة | المعنى |
|----------|--------|
| `RateLimit-Limit` | حصتك اليومية. |
| `RateLimit-Remaining` | الطلبات المتبقية اليوم. |
| `RateLimit-Reset` | الثواني المتبقية حتى تتجدد الحصة. |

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

الملف [`clients/javascript/way2quran.mjs`](clients/javascript/way2quran.mjs) ملف واحد بلا اعتماديات. انسخه إلى مشروعك أو استورده من هذا المستودع. يتضمن الدوال: `listReciters` و`allReciters` و`getReciter` و`listRecitations` و`listSurahs` و`getAudio`. وعند أي فشل يرمي خطأ من النوع `Way2QuranError` يحمل `status` و`message` و`requestId` و`retryAfter`. التفاصيل والمثال في [README.md](README.md#javascript-client).

## الأمثلة

| المثال | التشغيل | ما يوضحه |
|--------|---------|----------|
| [`examples/curl.sh`](examples/curl.sh) | `bash examples/curl.sh hosary 1` (يحتاج `jq`) | البدء السريع، والتسجيلات وأساليبها، والإشارة، وخطأ مقصود |
| [`examples/javascript/browser-player.html`](examples/javascript/browser-player.html) | افتح الملف في المتصفح | البحث (بالصفحات)، واختيار التسجيل والسورة، والتشغيل، وعرض الإشارة |
| [`examples/javascript/node-list-reciters.mjs`](examples/javascript/node-list-reciters.mjs) | `node examples/javascript/node-list-reciters.mjs` | تصفّح كل القراء بالعميل |
| [`examples/python/list_reciters.py`](examples/python/list_reciters.py) | `python examples/python/list_reciters.py` | تصفّح كل القراء بمكتبة `requests` |
| [`examples/python/play_surah_url.py`](examples/python/play_surah_url.py) | `python examples/python/play_surah_url.py abdul-basit-abdul-samad 36 mujawwad` | رابط تشغيل سورة واحدة وأسلوبها وإشارتها |

## الإبلاغ عن مشكلة

[افتح بلاغاً (issue)](../../issues/new/choose) في هذا المستودع. وعند خطأ في الواجهة اذكر عنوان الطلب ورمز الحالة والرسالة (`message`) والمعرّف (`requestId`). ولا تنشر أي بيانات شخصية.

## الترخيص

الشيفرة في هذا المستودع (العميل والأمثلة والسكربتات) مرخّصة بـ[رخصة MIT](LICENSE). أما **الصوت والبيانات** التي تقدمها الواجهة فلا تشملها رخصة MIT، وتخضع [لشروط استخدام الواجهة البرمجية](https://way2quran.com/ar/api-terms). راجع ملف [NOTICE](NOTICE).

</div>
