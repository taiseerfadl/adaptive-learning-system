import { describe, it, expect, afterAll } from "@jest/globals";
import { getStudentDashboardData } from "../../services/student-service";
import { prisma } from "../../lib/db/prisma";

describe("Student Dashboard Service & API Data Integrity", () => {
  afterAll(async () => {
    await prisma.$disconnect();
  });

  it("should fetch structured student dashboard data without throwing", async () => {
    const data = await getStudentDashboardData();
    expect(data).not.toBeNull();
    if (data) {
      expect(data.student).toBeDefined();
      expect(typeof data.student.id).toBe("number");
      expect(data.stats).toBeDefined();
      expect(typeof data.stats.totalCourses).toBe("number");
      expect(typeof data.stats.averageCompletion).toBe("number");
      expect(Array.isArray(data.recentCourses)).toBe(true);
      expect(Array.isArray(data.skillTree)).toBe(true);
      expect(Array.isArray(data.upcomingAssessments)).toBe(true);
      expect(Array.isArray(data.recommendations)).toBe(true);
      expect(Array.isArray(data.studyPlan)).toBe(true);
    }
  });
});
