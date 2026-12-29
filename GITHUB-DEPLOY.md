# نشر Multi WA من GitHub

## ما الذي ينشره GitHub؟
عند تشغيل Workflow **Build and Publish Multi WA** على الفرع `termux-baileys`، يقوم GitHub بفحص المشروع وبناء صورة Docker ونشرها في GitHub Container Registry (GHCR)، بالإضافة إلى إنشاء ZIP كمرفق Actions.

GitHub Actions وGHCR لا يشغّلان خادم ويب دائمًا. يلزمك بعد نشر الصورة ربطها بخادم أو منصة استضافة تدعم Docker، وWebSockets، وتخزينًا دائمًا.

## صورة الحاوية
بعد نجاح البناء ستكون الصورة:
`ghcr.io/anas22150/elab-yala:latest`

## إعدادات التشغيل على خادم Docker
- Image: `ghcr.io/anas22150/elab-yala:latest`
- Container port: `3000`
- Environment:
  - `DASH_USER=admin`
  - `DASH_PASSWORD`: كلمة مرور فريدة قوية (16 حرفًا أو أكثر)
  - `PORT=3000`
  - `DATA_DIR=/app/data`
- Persistent volume: اربط مجلدًا دائمًا على `/app/data`.

لا تنشر كلمة المرور أو ملفات البيانات أو جلسات الربط في GitHub. فعّل HTTPS، ولا تشارك رموز QR أو ملفات الجلسات.

## تشغيل Workflow
1. افتح تبويب Actions في المستودع.
2. اختر **Build and Publish Multi WA**.
3. اضغط **Run workflow** واختر الفرع `termux-baileys`.
4. انتظر حتى تصبح النتيجة خضراء.
5. ستجد ZIP في Artifacts، وصورة Docker في Packages بعد نجاح التشغيل.

## حدود التطبيق
هذا مشروع طرف ثالث غير رسمي يعتمد WhatsApp Web عبر Chromium. لا يضمن استعادة كامل تاريخ الرسائل أو دعم جميع خصائص واتساب، وقد يتأثر بتحديثات الخدمة. استخدمه لحساباتك فقط، وتجنب الإرسال المزعج أو الجماعي.
