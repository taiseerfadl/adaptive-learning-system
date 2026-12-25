# توثيق الإصلاحات الجذرية للمصادقة ونظام المدرب (`AUTH_AND_INSTRUCTOR_FIXES.md`)

## 1. السبب الجذري لمشكلة «يجب تسجيل الدخول أولًا» وتصفير الإحصائيات
1. **انتهاء صلاحية `accessToken` القصيرة (15 دقيقة) مع بقاء `refreshToken` صالحًا في المتصفح وقاعدة البيانات:**
   - كان `authenticateInstructorSession()` في `lib/auth/instructor-guard.ts` (وكذلك دوال التحقق المكررة في `app/api/instructor/courses/route.ts` و`app/api/notifications/route.ts`) يقرأ كوكي `accessToken` فقط ولا يسترد الجلسة من `refreshToken` المخزن في جدول `sessions` في MySQL.
   - بعد إعادة تشغيل الجهاز أو مرور 15 دقيقة، تنتهي صلاحية `accessToken` بينما يبقى `refreshToken` ساريًا.
2. **حالة السباق (Race Condition) عند تحميل صفحات المدرب:**
   - لم يكن `app/instructor/layout.tsx` ينتظر اكتمال `AuthProvider.refreshUser()`، ولم يكن `middleware.ts` يحمي مسارات `/instructor`.
   - كانت صفحات المدرب ترسل `fetch("/api/instructor/...")` فور التركيب قبل انتهاء `/api/auth/refresh`، فتستلم `401` («يجب تسجيل الدخول أولًا») وتعرض أصفارًا.
   - كما أن استدعاء `/api/auth/refresh` بشكل متزامن من أكثر من مكوّن كان يؤدي إلى تدوير `refreshTokenHash` في الطلب الأول وفشل الطلب الثاني وحذف الكوكيز.
3. **توقف MySQL بعد إعادة تشغيل الجهاز:**
   - عند توقف خدمة MySQL في XAMPP (المنفذ `3306`)، يفشل الاتصال بقاعدة البيانات في كل من تسجيل الدخول واسترجاع الجلسات.

---

## 2. الملفات التي تم تعديلها أو إنشاؤها وسبب التغيير
| الملف | التغيير وسببه |
|---|---|
| `lib/auth/instructor-guard.ts` | توحيد التحقق في `getAuthenticatedSessionUser()` و`authenticateInstructorSession()` مع استرداد تلقائي للجلسة عبر `refreshToken` (المتحقق منه في جدول `sessions` في MySQL) وإعادة إصدار كوكي `accessToken` دون تدوير متعارض. |
| `lib/api/instructor-fetch.ts` | إنشاء `instructorFetch()` و`refreshSessionOnce()` لتوحيد طلبات العميل مع `credentials: "include"` ومنع استدعاء `/api/auth/refresh` أكثر من مرة بالتوازي. |
| `context/auth-context.tsx` | ربط `refreshUser()` بدالة `refreshSessionOnce()` الموحدة لمنع سباق تجديد التوكن. |
| `app/api/auth/me/route.ts` | الاعتماد على `getAuthenticatedSessionUser()` لاسترداد الجلسة عبر `refreshToken` عند انتهاء `accessToken`. |
| `app/api/instructor/courses/route.ts` | إزالة دالة التحقق المكررة والاعتماد على `authenticateInstructorSession()`. |
| `app/api/notifications/route.ts` | إزالة التحقق المكرر والاعتماد على `getAuthenticatedSessionUser()`. |
| `middleware.ts` | إضافة `/instructor` إلى `protectedRoutes` لإعادة توجيه الطلبات غير المصادق عليها إلى `/auth/login`. |
| `components/instructor/instructor-auth-gate.tsx` و`app/instructor/layout.tsx` | انتظار اكتمال التحقق من الجلسة في `AuthProvider` قبل عرض صفحات المدرب ومنع ظهور رسائل `401` اللحظية. |
| صفحات المدرب (`page.tsx`, `my-courses/page.tsx`, `content/page.tsx`, `skills/page.tsx`, `students/page.tsx`, `students/[studentId]/page.tsx`, `attendance/page.tsx`, `analytics/page.tsx`, `notifications/page.tsx`) | استخدام `instructorFetch()` الموحد بدل `fetch()` المباشر. |
| `tests/auth-instructor-regression.test.ts` | إضافة اختبارات Regression شاملة للمصادقة، استرداد الجلسة، تعدد الطلبات المتزامنة، الجلسات المنتهية، وعزل المدربين. |

---

## 3. طريقة التحقق من استمرار الإصلاح بعد إعادة تشغيل الكمبيوتر
1. شغّل **MySQL** من لوحة تحكم XAMPP وتأكد من ظهور المنفذ `3306` باللون الأخضر.
2. شغّل خادم التطوير: `pnpm dev` (على المنفذ `3000`).
3. نفّذ فحص TypeScript: `.\node_modules\.bin\tsc.cmd --noEmit`.
4. نفّذ اختبارات منع رجوع المشكلة:
   ```powershell
   .\node_modules\.bin\tsx.cmd tests\auth-instructor-regression.test.ts
   ```
5. افتح `http://localhost:3000/auth/login` وسجّل الدخول بحساب المدرب، ثم حدّث `/instructor` وتنقل بين الصفحات وتأكد من استمرار الجلسة وظهور الدورات والإحصائيات الحقيقية.
