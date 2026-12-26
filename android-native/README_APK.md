# بناء ملف Android APK الأصلي (مع دعم مستشعر IR المدمج)

تم تجهيز ملفات مشروع أندرويد الأصلي داخل هذا المجلد (`android-native/`) بحيث يدعم:
- **مستشعر الأشعة تحت الحمراء المدمج في الهاتف (`ConsumerIrManager`)** عبر `window.AndroidIR` لإرسال نبضات **Sharp 15-bit** و **NEC 38kHz** بدقة الميكروثانية.
- **الاتصال عبر الواي فاي (Wi-Fi)** لاكتشاف شاشات Sharp Android TV وإرسال الأوامر.
- **الاهتزاز اللمسي** والتخزين المحلي الكامل بدون إنترنت.

## خطوات استخراج ملف APK جاهز للتثبيت (على جهازك أو GitHub Actions)

1. ابنِ واجهة التطبيق:
   ```bash
   npm install
   npm run build
   ```

2. انسخ ملفات `dist/` إلى مجلد الأصول في أندرويد:
   ```bash
   mkdir -p android-native/app/src/main/assets/public
   cp -r dist/* android-native/app/src/main/assets/public/
   ```

3. افتح المجلد `android-native/` داخل **Android Studio**، ثم اختر:
   `Build` ← `Build Bundle(s) / APK(s)` ← `Build APK(s)`

4. أو عبر سطر الأوامر (عند توفر Android SDK و Java 17):
   ```bash
   cd android-native
   ./gradlew assembleRelease
   ```

سيخرج ملف التثبيت في:
`app/build/outputs/apk/release/app-release.apk`

> ملاحظة: واجهة الجافاسكربت تستدعي `window.AndroidIR.transmit(freq, pattern)` مباشرة. في `MainActivity.kt` تأكد عند تمرير مصفوفة أرقام من JS إلى `@JavascriptInterface` باستخدام `JSON.stringify(pattern)` إن لزم في بيئة WebView قديمة.
