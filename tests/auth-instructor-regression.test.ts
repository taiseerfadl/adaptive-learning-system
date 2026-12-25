import "dotenv/config";
import assert from "node:assert/strict";
import { prisma } from "../lib/db/prisma";
import {
  generateAccessToken,
  generateRefreshToken,
} from "../lib/auth/jwt";
import { hashToken } from "../lib/auth/hash";

const BASE_URL = process.env.TEST_BASE_URL ?? "http://localhost:3000";

async function run() {
  console.log("Running Auth & Instructor Regression Tests against", BASE_URL);

  // 1. Middleware protection: /instructor without cookies redirects to /auth/login
  const unauthPageRes = await fetch(`${BASE_URL}/instructor`, {
    redirect: "manual",
  });
  assert.equal(
    unauthPageRes.status,
    307,
    `Expected /instructor without cookies to redirect (307), got ${unauthPageRes.status}`,
  );
  const location = unauthPageRes.headers.get("location") ?? "";
  assert.ok(
    location.includes("/auth/login"),
    `Expected redirect to /auth/login, got ${location}`,
  );
  console.log("PASS 1: Middleware redirects unauthenticated /instructor -> /auth/login");

  // 2. Unauthenticated API calls must return 401
  for (const endpoint of [
    "/api/auth/me",
    "/api/instructor/courses",
    "/api/instructor/skills",
    "/api/instructor/students",
    "/api/notifications",
  ]) {
    const res = await fetch(`${BASE_URL}${endpoint}`);
    assert.equal(
      res.status,
      401,
      `Expected 401 for unauthenticated GET ${endpoint}, got ${res.status}`,
    );
  }
  console.log("PASS 2: All protected instructor/auth APIs reject unauthenticated requests (401)");

  // 3. Create an isolated valid DB session for instructor userId=2
  const sessionId = `regression-session-${Date.now()}`;
  const refreshToken = generateRefreshToken(2, "INSTRUCTOR", sessionId);
  const accessToken = generateAccessToken(2, "INSTRUCTOR", sessionId);

  await prisma.session.create({
    data: {
      id: sessionId,
      userId: 2,
      refreshTokenHash: hashToken(refreshToken),
      expiresAt: new Date(Date.now() + 3600_000),
    },
  });

  try {
    // 4. Valid accessToken works across all instructor endpoints & returns real DB data
    const accessCookie = { Cookie: `accessToken=${accessToken}` };
    const meRes = await fetch(`${BASE_URL}/api/auth/me`, { headers: accessCookie });
    assert.equal(meRes.status, 200);
    const meJson = await meRes.json();
    assert.equal(meJson.authenticated, true);
    assert.equal(meJson.user?.id, 2);
    assert.equal(meJson.user?.role, "INSTRUCTOR");

    const coursesRes = await fetch(`${BASE_URL}/api/instructor/courses`, {
      headers: accessCookie,
    });
    assert.equal(coursesRes.status, 200);
    const coursesJson = await coursesRes.json();
    assert.equal(coursesJson.success, true);
    assert.ok(Array.isArray(coursesJson.data?.courses));
    console.log(
      `PASS 3: Valid accessToken retrieves userId=2 and ${coursesJson.data.courses.length} real course(s)`,
    );

    // 5. Expired/missing accessToken + valid refreshToken recovers automatically (no 401!)
    const refreshOnlyCookie = { Cookie: `refreshToken=${refreshToken}` };
    const [recMe, recCourses, recSkills, recStudents, recNotif] =
      await Promise.all([
        fetch(`${BASE_URL}/api/auth/me`, { headers: refreshOnlyCookie }),
        fetch(`${BASE_URL}/api/instructor/courses`, { headers: refreshOnlyCookie }),
        fetch(`${BASE_URL}/api/instructor/skills`, { headers: refreshOnlyCookie }),
        fetch(`${BASE_URL}/api/instructor/students`, { headers: refreshOnlyCookie }),
        fetch(`${BASE_URL}/api/notifications`, { headers: refreshOnlyCookie }),
      ]);

    for (const [name, res] of [
      ["/api/auth/me", recMe],
      ["/api/instructor/courses", recCourses],
      ["/api/instructor/skills", recSkills],
      ["/api/instructor/students", recStudents],
      ["/api/notifications", recNotif],
    ] as const) {
      assert.equal(
        res.status,
        200,
        `Expected 200 via refreshToken recovery on ${name}, got ${res.status}`,
      );
    }
    console.log("PASS 4: Concurrent requests with expired/missing accessToken + valid refreshToken all recover (200)");

    // 6. Invalid/expired refreshToken must be rejected (401)
    const badRefreshRes = await fetch(`${BASE_URL}/api/instructor/courses`, {
      headers: { Cookie: "refreshToken=invalid.token.value" },
    });
    assert.equal(badRefreshRes.status, 401);
    console.log("PASS 5: Invalid refreshToken is rejected with 401");

    // 7. Cross-instructor isolation: user 1 cannot access user 2's course 4
    const s1Id = `regression-s1-${Date.now()}`;
    const s1Token = generateAccessToken(1, "INSTRUCTOR", s1Id);
    const s1Refresh = generateRefreshToken(1, "INSTRUCTOR", s1Id);
    await prisma.session.create({
      data: {
        id: s1Id,
        userId: 1,
        refreshTokenHash: hashToken(s1Refresh),
        expiresAt: new Date(Date.now() + 3600_000),
      },
    });
    try {
      const crossRes = await fetch(`${BASE_URL}/api/instructor/courses/4`, {
        headers: { Cookie: `accessToken=${s1Token}` },
      });
      assert.ok(
        crossRes.status === 401 || crossRes.status === 403 || crossRes.status === 404,
        `Expected 401/403/404 for cross-instructor access, got ${crossRes.status}`,
      );
      console.log(`PASS 6: Cross-instructor access blocked (${crossRes.status})`);
    } finally {
      await prisma.session.delete({ where: { id: s1Id } }).catch(() => {});
    }
  } finally {
    await prisma.session.delete({ where: { id: sessionId } }).catch(() => {});
    await prisma.$disconnect();
  }

  console.log("ALL REGRESSION TESTS PASSED.");
}

run().catch((err) => {
  console.error("REGRESSION_TEST_FAILED:", err);
  process.exit(1);
});
