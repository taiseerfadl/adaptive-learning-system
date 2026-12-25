import "dotenv/config";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { prisma } from "../lib/db/prisma";
import { generateAccessToken } from "../lib/auth/jwt";

const BASE_URL = process.env.TEST_BASE_URL ?? "http://localhost:3000";

async function run() {
  console.log("Running Instructor Features Regression Tests against", BASE_URL);

  const sessionId = `feat-reg-${Date.now()}`;
  const accessToken = generateAccessToken(2, "INSTRUCTOR", sessionId);
  await prisma.session.create({
    data: {
      id: sessionId,
      userId: 2,
      refreshTokenHash: `feat-reg-hash-${Date.now()}`,
      expiresAt: new Date(Date.now() + 3600_000),
    },
  });

  const headers = {
    "Content-Type": "application/json",
    Cookie: `accessToken=${accessToken}`,
  };

  let tempCourseId: number | null = null;
  let tempStudentId: number | null = null;
  let uploadedFilePath: string | null = null;

  try {
    // 1. Create temp course
    const createRes = await fetch(`${BASE_URL}/api/instructor/courses`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        title: "دورة اختبار سلة المهملات المؤقتة",
        description: "وصف اختباري مؤقت لاختبار الحذف والاستعادة.",
        category: "تطوير الويب",
        pricingType: "free",
        price: 0,
      }),
    });
    assert.equal(createRes.status, 201);
    const createJson = await createRes.json();
    tempCourseId = Number(createJson.data.course.id);
    console.log("PASS 1: Created isolated temp course ID:", tempCourseId);

    // 2. Soft delete -> appears in trash with deletedAt
    const softDelRes = await fetch(
      `${BASE_URL}/api/instructor/courses/${tempCourseId}`,
      { method: "DELETE", headers },
    );
    assert.equal(softDelRes.status, 200);

    const trashRes = await fetch(
      `${BASE_URL}/api/instructor/courses?trashed=true`,
      { headers },
    );
    assert.equal(trashRes.status, 200);
    const trashJson = await trashRes.json();
    const trashedCourse = (trashJson.data?.courses ?? []).find(
      (c: { id: string }) => Number(c.id) === tempCourseId,
    );
    assert.ok(trashedCourse, "Soft-deleted course must appear in trash");
    assert.ok(trashedCourse.deletedAt, "Trashed course must include deletedAt");
    console.log("PASS 2: Soft-deleted course moved to Trash with deletedAt");

    // 3. Restore course -> disappears from trash, reappears in active courses
    const restoreRes = await fetch(
      `${BASE_URL}/api/instructor/courses/${tempCourseId}/restore`,
      { method: "POST", headers },
    );
    assert.equal(restoreRes.status, 200);
    const activeRes = await fetch(`${BASE_URL}/api/instructor/courses`, {
      headers,
    });
    const activeJson = await activeRes.json();
    const restoredFound = (activeJson.data?.courses ?? []).some(
      (c: { id: string }) => Number(c.id) === tempCourseId,
    );
    assert.ok(restoredFound, "Restored course must appear in active courses");
    console.log("PASS 3: Course restored from Trash to active list");

    // 4. Move to trash again & block permanent delete when a student is enrolled
    await fetch(`${BASE_URL}/api/instructor/courses/${tempCourseId}`, {
      method: "DELETE",
      headers,
    });

    const tempUser = await prisma.user.create({
      data: {
        name: "طالب اختبار مؤقت",
        username: `temp_stu_${Date.now()}`,
        email: `temp_stu_${Date.now()}@example.com`,
        passwordHash: "temp-hash-not-used",
        role: "STUDENT",
        status: "ACTIVE",
        student: { create: {} },
      },
    });
    tempStudentId = tempUser.id;
    await prisma.enrollment.create({
      data: {
        courseId: tempCourseId,
        studentId: tempStudentId,
        status: "APPROVED",
      },
    });

    const blockedDelRes = await fetch(
      `${BASE_URL}/api/instructor/courses/${tempCourseId}?permanent=true`,
      { method: "DELETE", headers },
    );
    assert.equal(
      blockedDelRes.status,
      409,
      `Expected 409 when enrolled student exists, got ${blockedDelRes.status}`,
    );
    console.log("PASS 4: Permanent delete blocked (409) when course has enrolled students");

    // 5. Remove temp enrollment/student -> permanent delete now succeeds (200)
    await prisma.enrollment.deleteMany({ where: { courseId: tempCourseId } });
    await prisma.user.delete({ where: { id: tempStudentId } });
    tempStudentId = null;

    const permDelRes = await fetch(
      `${BASE_URL}/api/instructor/courses/${tempCourseId}?permanent=true`,
      { method: "DELETE", headers },
    );
    assert.equal(permDelRes.status, 200);
    tempCourseId = null;
    console.log("PASS 5: Permanent delete succeeded (200) when 0 students enrolled");

    // 6. YouTube OAuth status & Cloudflare Stream status endpoints
    const ytRes = await fetch(`${BASE_URL}/api/instructor/youtube/status`, {
      headers,
    });
    assert.equal(ytRes.status, 200);
    const ytJson = await ytRes.json();
    assert.equal(ytJson.success, true);
    assert.equal(typeof ytJson.data?.oauthConfigured, "boolean");

    const cfRes = await fetch(`${BASE_URL}/api/instructor/cloudflare/status`, {
      headers,
    });
    assert.equal(cfRes.status, 200);
    const cfJson = await cfRes.json();
    assert.equal(cfJson.success, true);
    assert.equal(typeof cfJson.data?.configured, "boolean");
    console.log("PASS 6: YouTube & Cloudflare status APIs verified");

    // 7. Image upload verification
    const pngBytes = Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
      "base64",
    );
    const form = new FormData();
    form.append("file", new Blob([pngBytes], { type: "image/png" }), "reg.png");
    const uploadRes = await fetch(`${BASE_URL}/api/upload/image`, {
      method: "POST",
      headers: { Cookie: `accessToken=${accessToken}` },
      body: form,
    });
    assert.equal(uploadRes.status, 201);
    const uploadJson = await uploadRes.json();
    uploadedFilePath = path.join(
      process.cwd(),
      "public",
      String(uploadJson.data.url).replace(/^\//, ""),
    );
    assert.ok(fs.existsSync(uploadedFilePath), "Uploaded image must exist on disk");
    console.log("PASS 7: Cover image upload saved file on disk:", uploadJson.data.url);
  } finally {
    if (tempCourseId) {
      await prisma.enrollment.deleteMany({ where: { courseId: tempCourseId } }).catch(() => {});
      await prisma.course.delete({ where: { id: tempCourseId } }).catch(() => {});
    }
    if (tempStudentId) {
      await prisma.user.delete({ where: { id: tempStudentId } }).catch(() => {});
    }
    if (uploadedFilePath && fs.existsSync(uploadedFilePath)) {
      fs.unlinkSync(uploadedFilePath);
    }
    await prisma.session.delete({ where: { id: sessionId } }).catch(() => {});
    await prisma.$disconnect();
  }

  console.log("ALL INSTRUCTOR FEATURE REGRESSION TESTS PASSED.");
}

run().catch((err) => {
  console.error("FEATURE_REGRESSION_FAILED:", err);
  process.exit(1);
});
