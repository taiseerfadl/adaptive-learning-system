import "dotenv/config";
import { getStudentDashboardData } from "../services/student-service";
import { prisma } from "../lib/db/prisma";

async function main() {
  console.log("Testing Student Dashboard Service...");
  const data = await getStudentDashboardData();

  if (!data) {
    console.error("FAIL: getStudentDashboardData returned null");
    process.exit(1);
  }

  console.log("SUCCESS: Student Dashboard Data loaded!");
  console.log("Student:", data.student);
  console.log("Stats:", data.stats);
  console.log("Recent Courses count:", data.recentCourses.length);
  console.log("Learning Path:", data.learningPath ? data.learningPath.courseTitle : "None");
  console.log("Skills count:", data.skillTree.length);
  console.log("Upcoming Assessments count:", data.upcomingAssessments.length);
  console.log("Recommendations count:", data.recommendations.length);
  console.log("Study Plan tasks count:", data.studyPlan.length);
}

main()
  .catch((e) => {
    console.error("TEST_ERROR:", e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
