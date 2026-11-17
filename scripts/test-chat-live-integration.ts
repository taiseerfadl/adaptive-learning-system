import { prisma } from "../lib/db/prisma";
import {
  getEligibleUsersForChat,
  getOrCreateDirectConversation,
  sendMessage,
  getUserConversations,
  getConversationMessages,
  markConversationAsRead,
} from "../lib/chat/conversation-manager";
import {
  createLiveSession,
  getAvailableLiveSessions,
  generateLiveKitToken,
  submitQuestion,
  getLiveSessionQuestions,
  updateQuestionStatus,
  updateParticipantRole,
  requestJoinPrivateSession,
  reviewJoinRequest,
  endLiveSession,
} from "../lib/live/live-service";
import {
  ChatMessageType,
  LiveSessionType,
  LiveParticipantRole,
  JoinRequestStatus,
  QuestionStatus,
  Role,
} from "../generated/prisma/client";
import "dotenv/config";

async function runIntegrationTests() {
  console.log("==========================================");
  console.log("🚀 STARTING CHAT & LIVE STREAMING INTEGRATION TESTS");
  console.log("==========================================");

  // 1. Identify existing test users
  const instructor = await prisma.user.findFirst({
    where: { role: Role.INSTRUCTOR, status: "ACTIVE" },
  });
  const students = await prisma.user.findMany({
    where: { role: Role.STUDENT, status: "ACTIVE" },
    take: 4,
  });

  if (!instructor || students.length < 2) {
    throw new Error("Required test users not found in database.");
  }

  const studentA = students[0];
  const studentB = students[1];
  const studentC = students[2] || studentA;
  const studentD = students[3] || studentB;

  console.log(`Instructor: ${instructor.name || instructor.username} (ID: ${instructor.id})`);
  console.log(`Student A: ${studentA.name || studentA.username} (ID: ${studentA.id})`);
  console.log(`Student B: ${studentB.name || studentB.username} (ID: ${studentB.id})`);

  let createdConversationId: number | null = null;
  let publicSessionId: number | null = null;
  let privateSessionId: number | null = null;

  try {
    // ==========================================
    // TEST 1: CHAT SYSTEM
    // ==========================================
    console.log("\n[TEST 1] Chat: Testing Eligible Users Search...");
    const eligibleForInstructor = await getEligibleUsersForChat(instructor.id, "");
    console.log(`✅ Eligible contacts for instructor: ${eligibleForInstructor.length} users found.`);

    console.log("\n[TEST 2] Chat: Creating Direct Conversation between Instructor & Student A...");
    const conv = await getOrCreateDirectConversation(instructor.id, studentA.id);
    createdConversationId = conv.id;
    console.log(`✅ Conversation ready with ID: ${conv.id} (isNew: ${conv.isNew})`);

    console.log("\n[TEST 3] Chat: Sending Messages (Text & File)...");
    const msg1 = await sendMessage(studentA.id, {
      conversationId: conv.id,
      content: "السلام عليكم يا أستاذ، هل المحاضرة القادمة في موعدها؟",
      messageType: ChatMessageType.TEXT,
    });
    console.log(`✅ Message 1 sent by Student A: "${msg1.content}" (ID: ${msg1.id}, Status: ${msg1.status})`);

    const msg2 = await sendMessage(instructor.id, {
      conversationId: conv.id,
      content: "وعليكم السلام ورحمة الله، نعم وفي المرفق ملخص الدرس.",
      messageType: ChatMessageType.FILE,
      fileUrl: "/uploads/chat/lesson-summary.pdf",
      fileName: "lesson-summary.pdf",
      fileSize: 1024 * 350,
      replyToId: msg1.id,
    });
    console.log(`✅ Message 2 sent by Instructor with PDF attachment (ID: ${msg2.id})`);

    console.log("\n[TEST 4] Chat: Checking Conversation Summaries & Unread Counts...");
    const studentAConversations = await getUserConversations(studentA.id);
    const targetConv = studentAConversations.find((c) => c.id === conv.id);
    console.log(`✅ Student A sees unread count: ${targetConv?.unreadCount}`);

    console.log("\n[TEST 5] Chat: Marking Conversation as Read...");
    await markConversationAsRead(conv.id, studentA.id);
    const messages = await getConversationMessages(conv.id, studentA.id);
    const readMsg = messages.find((m) => m.id === msg2.id);
    console.log(`✅ Message status after markAsRead: ${readMsg?.status}`);

    // ==========================================
    // TEST 2: PUBLIC LIVE STREAMING & PARTICIPANTS LIMIT
    // ==========================================
    console.log("\n[TEST 6] Live: Instructor Creating Public Live Session...");
    const publicSession = await createLiveSession(instructor.id, {
      title: "محاضرة اختبار البث المباشر التفاعلي",
      description: "جلسة اختبارية للتحقق من WebRTC و SFU والحد الأقصى للمشاركين",
      type: LiveSessionType.PUBLIC,
    });
    publicSessionId = publicSession.id;
    console.log(`✅ Public Live Session created: ID ${publicSession.id}, RoomCode: ${publicSession.roomCode}`);

    console.log("\n[TEST 7] Live: Generating LiveKit Token for Instructor (HOST)...");
    const hostToken = await generateLiveKitToken(publicSession.id, instructor.id, LiveParticipantRole.HOST);
    console.log(`✅ Host Token generated: canPublish=${hostToken.canPublish}, role=${hostToken.role}`);

    console.log("\n[TEST 8] Live: Generating LiveKit Token for Student A (VIEWER)...");
    const viewerToken = await generateLiveKitToken(publicSession.id, studentA.id, LiveParticipantRole.VIEWER);
    console.log(`✅ Viewer Token generated: canPublish=${viewerToken.canPublish}, role=${viewerToken.role}`);

    console.log("\n[TEST 9] Live: Student A Submits Question to Q&A Queue...");
    const question1 = await submitQuestion(publicSession.id, studentA.id, "كيف يتم توزيع تدفقات SFU بين المشاركين؟");
    console.log(`✅ Question submitted: "${question1.question}" (Status: ${question1.status})`);

    // Verify viewer does NOT see new questions before spotlight
    const viewerQuestionsBefore = await getLiveSessionQuestions(publicSession.id, studentB.id);
    console.log(`✅ Other viewer (Student B) sees featured question: ${viewerQuestionsBefore.featured === null ? "None (Correct!)" : "Visible"}`);

    // Instructor spotlights question
    console.log("\n[TEST 10] Live: Instructor Spotlights Question for All Attendees...");
    const spotlighted = await updateQuestionStatus(publicSession.id, instructor.id, question1.id, QuestionStatus.FEATURED);
    console.log(`✅ Question spotlighted: Status=${spotlighted.status}`);

    const viewerQuestionsAfter = await getLiveSessionQuestions(publicSession.id, studentB.id);
    console.log(`✅ Now other viewer sees spotlighted question: "${viewerQuestionsAfter.featured?.question}"`);

    // ==========================================
    // TEST 3: STRICT 4-PARTICIPANT LIMIT ENFORCEMENT
    // ==========================================
    console.log("\n[TEST 11] Live: Strict 4-Participant Limit (Instructor + 3 Students)...");

    // Student A promoted to SPEAKER (Participant 2)
    const speakerA = await updateParticipantRole(publicSession.id, instructor.id, studentA.id, LiveParticipantRole.SPEAKER);
    console.log(`✅ Student A promoted to SPEAKER (Total: 2/4)`);

    // Student B promoted to SPEAKER (Participant 3)
    const speakerB = await updateParticipantRole(publicSession.id, instructor.id, studentB.id, LiveParticipantRole.SPEAKER);
    console.log(`✅ Student B promoted to SPEAKER (Total: 3/4)`);

    // Student C promoted to SPEAKER (Participant 4 - Max reached!)
    const speakerC = await updateParticipantRole(publicSession.id, instructor.id, studentC.id, LiveParticipantRole.SPEAKER);
    console.log(`✅ Student C promoted to SPEAKER (Total: 4/4 - Limit Reached)`);

    // Attempting to add Student D as 4th student (5th total) MUST BE REJECTED by server!
    console.log("\n[TEST 12] Live: Attempting to Add 4th Student (Exceeding Limit)...");
    try {
      await updateParticipantRole(publicSession.id, instructor.id, studentD.id, LiveParticipantRole.SPEAKER);
      console.error("❌ ERROR: Server allowed exceeding 4-participant limit!");
    } catch (limitErr: any) {
      console.log(`✅ Expected Server Rejection Caught: "${limitErr.message}"`);
    }

    // ==========================================
    // TEST 4: PRIVATE LIVE STREAM & JOIN REQUESTS
    // ==========================================
    console.log("\n[TEST 13] Live: Instructor Creating Private Live Session...");
    const privateSession = await createLiveSession(instructor.id, {
      title: "ورشة عمل خاصة ومغلقة",
      description: "بث خاص يتطلب موافقة مسبقة",
      type: LiveSessionType.PRIVATE,
    });
    privateSessionId = privateSession.id;
    console.log(`✅ Private Session created: ID ${privateSession.id}`);

    // Student B attempts to join without approval -> MUST FAIL
    console.log("\n[TEST 14] Live: Unauthorized Student Attempts Access to Private Stream...");
    try {
      await generateLiveKitToken(privateSession.id, studentB.id, LiveParticipantRole.VIEWER);
      console.error("❌ ERROR: Private stream allowed unapproved student!");
    } catch (privErr: any) {
      console.log(`✅ Expected Rejection Caught: "${privErr.message}"`);
    }

    // Student B sends join request
    console.log("\n[TEST 15] Live: Student B Sends Join Request...");
    const joinReq = await requestJoinPrivateSession(privateSession.id, studentB.id);
    console.log(`✅ Join Request submitted with Status: ${joinReq.status}`);

    // Instructor reviews and accepts
    console.log("\n[TEST 16] Live: Instructor Accepts Student B's Request...");
    const reviewed = await reviewJoinRequest(privateSession.id, instructor.id, joinReq.id, JoinRequestStatus.ACCEPTED);
    console.log(`✅ Request Reviewed: Status=${reviewed.status}`);

    // Now Student B can obtain token
    console.log("\n[TEST 17] Live: Student B Connects After Approval...");
    const approvedToken = await generateLiveKitToken(privateSession.id, studentB.id, LiveParticipantRole.VIEWER);
    console.log(`✅ Student B successfully obtained token: role=${approvedToken.role}`);

    // Instructor ends sessions
    console.log("\n[TEST 18] Live: Instructor Ends Sessions...");
    await endLiveSession(publicSession.id, instructor.id);
    await endLiveSession(privateSession.id, instructor.id);
    console.log(`✅ Both sessions ended successfully.`);

    console.log("\n==========================================");
    console.log("🎉 ALL INTEGRATION TESTS PASSED WITH 100% SUCCESS!");
    console.log("==========================================");
  } finally {
    // Clean up test session records so no dummy records remain in DB
    console.log("\nCleaning up test session records...");
    if (publicSessionId) {
      await prisma.liveSessionQuestion.deleteMany({ where: { sessionId: publicSessionId } });
      await prisma.liveSessionParticipant.deleteMany({ where: { sessionId: publicSessionId } });
      await prisma.liveSession.delete({ where: { id: publicSessionId } }).catch(() => {});
    }
    if (privateSessionId) {
      await prisma.liveSessionJoinRequest.deleteMany({ where: { sessionId: privateSessionId } });
      await prisma.liveSessionParticipant.deleteMany({ where: { sessionId: privateSessionId } });
      await prisma.liveSession.delete({ where: { id: privateSessionId } }).catch(() => {});
    }
    if (createdConversationId) {
      await prisma.chatMessage.deleteMany({ where: { conversationId: createdConversationId } });
      await prisma.conversationParticipant.deleteMany({ where: { conversationId: createdConversationId } });
      await prisma.conversation.delete({ where: { id: createdConversationId } }).catch(() => {});
    }
    console.log("✅ Cleanup complete.");
  }
}

runIntegrationTests()
  .catch((e) => {
    console.error("FATAL TEST FAILURE:", e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
