import { prisma } from "@/lib/db/prisma";
import {
  LiveSessionStatus,
  LiveSessionType,
  LiveParticipantRole,
  JoinRequestStatus,
  QuestionStatus,
  Role,
} from "@/generated/prisma/client";
import { AccessToken } from "livekit-server-sdk";
import type { CreateLiveSessionInput } from "@/lib/validators/live-schema";
import { randomBytes } from "crypto";

const MAX_TOTAL_SPEAKERS = 4; // Instructor + 3 students

function getLiveKitCredentials() {
  const apiKey = process.env.LIVEKIT_API_KEY || "devkey";
  const apiSecret = process.env.LIVEKIT_API_SECRET || "secret";
  const livekitUrl = process.env.LIVEKIT_URL || process.env.NEXT_PUBLIC_LIVEKIT_URL || "ws://127.0.0.1:7880";
  return { apiKey, apiSecret, livekitUrl };
}

/**
 * Get available live sessions for student/instructor dashboard
 */
export async function getAvailableLiveSessions(userId: number, role: Role) {
  const sessions = await prisma.liveSession.findMany({
    where: {
      status: { in: [LiveSessionStatus.LIVE, LiveSessionStatus.SCHEDULED] },
    },
    include: {
      instructor: {
        select: {
          id: true,
          name: true,
          username: true,
          profileImageUrl: true,
        },
      },
      course: {
        select: {
          id: true,
          title: true,
          code: true,
        },
      },
      participants: {
        where: { leftAt: null },
        select: {
          id: true,
          userId: true,
          role: true,
          user: {
            select: {
              id: true,
              name: true,
              username: true,
              profileImageUrl: true,
            },
          },
        },
      },
      joinRequests: {
        where: { studentId: userId },
        select: {
          id: true,
          status: true,
          requestedAt: true,
        },
      },
      allowedStudents: {
        where: { studentId: userId },
        select: { id: true },
      },
    },
    orderBy: [
      { status: "asc" }, // LIVE comes before SCHEDULED if enum order, or handle explicitly
      { createdAt: "desc" },
    ],
  });

  return sessions.map((s) => {
    const isOwner = s.instructorId === userId;
    const userRequest = s.joinRequests[0] ?? null;
    const isPreAllowed = s.allowedStudents.length > 0;
    const activeSpeakersCount = s.participants.filter(
      (p) => p.role === LiveParticipantRole.HOST || p.role === LiveParticipantRole.SPEAKER
    ).length;

    let joinPermission: "GRANTED" | "PENDING" | "REJECTED" | "REQUIRES_REQUEST" = "GRANTED";

    if (s.type === LiveSessionType.PRIVATE && !isOwner && role === Role.STUDENT) {
      if (isPreAllowed || userRequest?.status === JoinRequestStatus.ACCEPTED) {
        joinPermission = "GRANTED";
      } else if (userRequest?.status === JoinRequestStatus.PENDING) {
        joinPermission = "PENDING";
      } else if (userRequest?.status === JoinRequestStatus.REJECTED) {
        joinPermission = "REJECTED";
      } else {
        joinPermission = "REQUIRES_REQUEST";
      }
    }

    return {
      id: s.id,
      roomCode: s.roomCode,
      title: s.title,
      description: s.description,
      type: s.type,
      status: s.status,
      startedAt: s.startedAt,
      instructor: s.instructor,
      course: s.course,
      viewerCount: s.participants.length,
      activeSpeakersCount,
      maxParticipants: s.maxParticipants,
      isOwner,
      joinPermission,
      joinRequestId: userRequest?.id ?? null,
      joinRequestStatus: userRequest?.status ?? null,
    };
  });
}

/**
 * Instructor creates a new live broadcast session
 */
export async function createLiveSession(
  instructorId: number,
  input: CreateLiveSessionInput
) {
  // Verify instructor role
  const instructor = await prisma.user.findUnique({
    where: { id: instructorId },
  });

  if (!instructor || (instructor.role !== Role.INSTRUCTOR && instructor.role !== Role.ADMIN)) {
    throw new Error("FORBIDDEN: فقط المدربون يستطيعون إنشاء بث مباشر.");
  }

  const roomCode = `live_${Date.now()}_${randomBytes(4).toString("hex")}`;

  const session = await prisma.$transaction(async (tx) => {
    const created = await tx.liveSession.create({
      data: {
        roomCode,
        instructorId,
        courseId: input.courseId ?? null,
        title: input.title.trim(),
        description: input.description?.trim() || null,
        type: input.type ?? LiveSessionType.PUBLIC,
        status: LiveSessionStatus.LIVE,
        startedAt: new Date(),
        maxParticipants: MAX_TOTAL_SPEAKERS,
      },
    });

    // Add instructor as HOST participant
    await tx.liveSessionParticipant.create({
      data: {
        sessionId: created.id,
        userId: instructorId,
        role: LiveParticipantRole.HOST,
      },
    });

    // If private and allowed students are provided, pre-whitelist them
    if (input.type === LiveSessionType.PRIVATE && input.allowedStudentIds?.length) {
      const allowedData = input.allowedStudentIds.map((studentId) => ({
        sessionId: created.id,
        studentId,
      }));
      await tx.liveSessionAllowedStudent.createMany({
        data: allowedData,
        skipDuplicates: true,
      });
    }

    return created;
  });

  return session;
}

/**
 * End a live broadcast session
 */
export async function endLiveSession(sessionId: number, instructorId: number) {
  const session = await prisma.liveSession.findUnique({
    where: { id: sessionId },
  });

  if (!session) {
    throw new Error("البث المباشر غير موجود.");
  }

  if (session.instructorId !== instructorId) {
    throw new Error("FORBIDDEN: لا تملك صلاحية إنهاء هذا البث.");
  }

  const updated = await prisma.liveSession.update({
    where: { id: sessionId },
    data: {
      status: LiveSessionStatus.ENDED,
      endedAt: new Date(),
    },
  });

  return updated;
}

/**
 * Student requests to join a private live session
 */
export async function requestJoinPrivateSession(sessionId: number, studentId: number) {
  const session = await prisma.liveSession.findUnique({
    where: { id: sessionId },
  });

  if (!session) {
    throw new Error("البث المباشر غير موجود.");
  }

  if (session.type !== LiveSessionType.PRIVATE) {
    return { status: JoinRequestStatus.ACCEPTED, alreadyAllowed: true };
  }

  // Check if student is pre-allowed
  const isPreAllowed = await prisma.liveSessionAllowedStudent.findUnique({
    where: {
      sessionId_studentId: {
        sessionId,
        studentId,
      },
    },
  });

  if (isPreAllowed) {
    return { status: JoinRequestStatus.ACCEPTED, alreadyAllowed: true };
  }

  // Create or reset join request to PENDING
  const request = await prisma.liveSessionJoinRequest.upsert({
    where: {
      sessionId_studentId: {
        sessionId,
        studentId,
      },
    },
    create: {
      sessionId,
      studentId,
      status: JoinRequestStatus.PENDING,
      requestedAt: new Date(),
    },
    update: {
      status: JoinRequestStatus.PENDING,
      requestedAt: new Date(),
      reviewedAt: null,
    },
    include: {
      student: {
        select: {
          id: true,
          name: true,
          username: true,
          profileImageUrl: true,
        },
      },
    },
  });

  return request;
}

/**
 * Instructor reviews a join request (accept/reject)
 */
export async function reviewJoinRequest(
  sessionId: number,
  instructorId: number,
  requestId: number,
  status: JoinRequestStatus
) {
  const session = await prisma.liveSession.findUnique({
    where: { id: sessionId },
  });

  if (!session || session.instructorId !== instructorId) {
    throw new Error("FORBIDDEN: لا تملك صلاحية إدارة طلبات هذا البث.");
  }

  const updated = await prisma.liveSessionJoinRequest.update({
    where: { id: requestId },
    data: {
      status,
      reviewedAt: new Date(),
    },
    include: {
      student: {
        select: {
          id: true,
          name: true,
          username: true,
        },
      },
    },
  });

  return updated;
}

/**
 * Get all pending join requests for a private session (for instructor)
 */
export async function getSessionJoinRequests(sessionId: number, instructorId: number) {
  const session = await prisma.liveSession.findUnique({
    where: { id: sessionId },
  });

  if (!session || session.instructorId !== instructorId) {
    throw new Error("FORBIDDEN: لا تملك صلاحية عرض طلبات هذا البث.");
  }

  return prisma.liveSessionJoinRequest.findMany({
    where: { sessionId },
    include: {
      student: {
        select: {
          id: true,
          name: true,
          username: true,
          profileImageUrl: true,
        },
      },
    },
    orderBy: { requestedAt: "desc" },
  });
}

/**
 * Generate LiveKit token with server-side security, SFU grants, and 4-participant limit
 */
export async function generateLiveKitToken(
  sessionId: number,
  userId: number,
  requestedRole: LiveParticipantRole = LiveParticipantRole.VIEWER
) {
  const session = await prisma.liveSession.findUnique({
    where: { id: sessionId },
    include: {
      participants: {
        where: { leftAt: null },
      },
    },
  });

  if (!session) {
    throw new Error("البث المباشر غير موجود.");
  }

  if (session.status === LiveSessionStatus.ENDED) {
    throw new Error("هذا البث المباشر قد انتهى.");
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      name: true,
      username: true,
      role: true,
      profileImageUrl: true,
    },
  });

  if (!user) {
    throw new Error("مستخدم غير صالح.");
  }

  const isInstructor = session.instructorId === userId;

  // Verify private session access
  if (session.type === LiveSessionType.PRIVATE && !isInstructor) {
    const isAllowed = await prisma.liveSessionAllowedStudent.findUnique({
      where: {
        sessionId_studentId: {
          sessionId,
          studentId: userId,
        },
      },
    });

    const isAccepted = await prisma.liveSessionJoinRequest.findFirst({
      where: {
        sessionId,
        studentId: userId,
        status: JoinRequestStatus.ACCEPTED,
      },
    });

    if (!isAllowed && !isAccepted) {
      throw new Error("ACCESS_DENIED: يتطلب هذا البث الخاص موافقة المدرب أولاً.");
    }
  }

  // Determine actual role and enforce limits
  let role: LiveParticipantRole = LiveParticipantRole.VIEWER;
  let canPublish = false;

  if (isInstructor) {
    role = LiveParticipantRole.HOST;
    canPublish = true;
  } else if (requestedRole === LiveParticipantRole.SPEAKER) {
    // Check if user was approved as speaker in DB
    const existingParticipant = session.participants.find((p) => p.userId === userId);
    const isAlreadySpeaker = existingParticipant?.role === LiveParticipantRole.SPEAKER;

    if (!isAlreadySpeaker) {
      throw new Error("SPEAKER_NOT_APPROVED: يجب موافقة المدرب أولاً على مشاركتك بالصوت والصورة.");
    }

    // SERVER-ENFORCED STRICT PARTICIPANT LIMIT (INSTRUCTOR + 3 STUDENTS = 4 MAX)
    const activeStudentSpeakers = session.participants.filter(
      (p) => p.role === LiveParticipantRole.SPEAKER && p.userId !== userId
    );

    if (activeStudentSpeakers.length >= 3) {
      throw new Error("PARTICIPANT_LIMIT_REACHED: تم الوصول إلى الحد الأقصى للمشاركين (المدرب و3 طلاب فقط).");
    }

    role = LiveParticipantRole.SPEAKER;
    canPublish = true;
  }

  // Update or insert participant record in DB
  await prisma.liveSessionParticipant.upsert({
    where: {
      sessionId_userId: {
        sessionId,
        userId,
      },
    },
    create: {
      sessionId,
      userId,
      role,
      joinedAt: new Date(),
    },
    update: {
      role,
      leftAt: null,
    },
  });

  const { apiKey, apiSecret, livekitUrl } = getLiveKitCredentials();

  // Generate LiveKit AccessToken
  const at = new AccessToken(apiKey, apiSecret, {
    identity: String(user.id),
    name: user.name || user.username,
    metadata: JSON.stringify({
      role,
      avatar: user.profileImageUrl,
      userId: user.id,
      username: user.username,
    }),
  });

  at.addGrant({
    roomJoin: true,
    room: session.roomCode,
    canPublish,
    canSubscribe: true,
    canPublishData: true,
  });

  const token = await at.toJwt();

  return {
    token,
    livekitUrl,
    roomCode: session.roomCode,
    role,
    canPublish,
    sessionTitle: session.title,
    instructorId: session.instructorId,
  };
}

/**
 * Promote or demote student speaker (strictly max 3 students)
 */
export async function updateParticipantRole(
  sessionId: number,
  instructorId: number,
  targetStudentId: number,
  newRole: LiveParticipantRole
) {
  const session = await prisma.liveSession.findUnique({
    where: { id: sessionId },
    include: {
      participants: { where: { leftAt: null } },
    },
  });

  if (!session || session.instructorId !== instructorId) {
    throw new Error("FORBIDDEN: لا تملك صلاحية إدارة المشاركين في هذا البث.");
  }

  if (targetStudentId === instructorId) {
    throw new Error("لا يمكن تعديل دور المدرب الرئيسي.");
  }

  if (newRole === LiveParticipantRole.SPEAKER) {
    // SERVER-ENFORCED STRICT PARTICIPANT LIMIT
    const currentSpeakers = session.participants.filter(
      (p) => p.role === LiveParticipantRole.SPEAKER && p.userId !== targetStudentId
    );

    if (currentSpeakers.length >= 3) {
      throw new Error("تم بلوغ الحد الأقصى للمشاركين بالصوت والصورة (المدرب و3 طلاب فقط). لا يمكن إضافة طالب رابع.");
    }
  }

  const updated = await prisma.liveSessionParticipant.upsert({
    where: {
      sessionId_userId: {
        sessionId,
        userId: targetStudentId,
      },
    },
    create: {
      sessionId,
      userId: targetStudentId,
      role: newRole,
    },
    update: {
      role: newRole,
    },
    include: {
      user: {
        select: {
          id: true,
          name: true,
          username: true,
          profileImageUrl: true,
        },
      },
    },
  });

  return updated;
}

/**
 * Moderator or participant controls media states (mute, camera, screen share)
 */
export async function updateParticipantMedia(
  sessionId: number,
  callerUserId: number,
  targetUserId: number,
  mediaState: { isMuted?: boolean; isCameraOff?: boolean; isScreenSharing?: boolean }
) {
  const session = await prisma.liveSession.findUnique({
    where: { id: sessionId },
  });

  if (!session) {
    throw new Error("البث المباشر غير موجود.");
  }

  const isInstructor = session.instructorId === callerUserId;
  const isSelf = callerUserId === targetUserId;

  if (!isInstructor && !isSelf) {
    throw new Error("FORBIDDEN: لا تملك صلاحية التحكم في وسائط هذا المشارك.");
  }

  const updated = await prisma.liveSessionParticipant.update({
    where: {
      sessionId_userId: {
        sessionId,
        userId: targetUserId,
      },
    },
    data: {
      ...(mediaState.isMuted !== undefined && { isMuted: mediaState.isMuted }),
      ...(mediaState.isCameraOff !== undefined && { isCameraOff: mediaState.isCameraOff }),
      ...(mediaState.isScreenSharing !== undefined && { isScreenSharing: mediaState.isScreenSharing }),
    },
  });

  return updated;
}

/**
 * Remove participant from session
 */
export async function removeParticipant(
  sessionId: number,
  instructorId: number,
  targetUserId: number
) {
  const session = await prisma.liveSession.findUnique({
    where: { id: sessionId },
  });

  if (!session || session.instructorId !== instructorId) {
    throw new Error("FORBIDDEN: لا تملك صلاحية إزالة المشاركين.");
  }

  await prisma.liveSessionParticipant.update({
    where: {
      sessionId_userId: {
        sessionId,
        userId: targetUserId,
      },
    },
    data: {
      leftAt: new Date(),
      role: LiveParticipantRole.VIEWER,
    },
  });
}

/**
 * Student submits a question in live session
 */
export async function submitQuestion(sessionId: number, studentId: number, questionText: string) {
  const session = await prisma.liveSession.findUnique({
    where: { id: sessionId },
  });

  if (!session || session.status === LiveSessionStatus.ENDED) {
    throw new Error("لا يمكن إرسال سؤال لبث منتهي أو غير موجود.");
  }

  const question = await prisma.liveSessionQuestion.create({
    data: {
      sessionId,
      studentId,
      question: questionText.trim(),
      status: QuestionStatus.NEW,
    },
    include: {
      student: {
        select: {
          id: true,
          name: true,
          username: true,
          profileImageUrl: true,
        },
      },
    },
  });

  return question;
}

/**
 * Get questions for session.
 * If user is instructor: all questions.
 * If viewer: only FEATURED question(s).
 */
export async function getLiveSessionQuestions(sessionId: number, userId: number) {
  const session = await prisma.liveSession.findUnique({
    where: { id: sessionId },
  });

  if (!session) return { all: [], featured: null };

  const isInstructor = session.instructorId === userId;

  if (isInstructor) {
    const all = await prisma.liveSessionQuestion.findMany({
      where: { sessionId },
      include: {
        student: {
          select: {
            id: true,
            name: true,
            username: true,
            profileImageUrl: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    const featured = all.find((q) => q.status === QuestionStatus.FEATURED) ?? null;
    return { all, featured };
  } else {
    // Student / Viewer only sees featured question and their own submitted questions
    const featured = await prisma.liveSessionQuestion.findFirst({
      where: { sessionId, status: QuestionStatus.FEATURED },
      include: {
        student: {
          select: {
            id: true,
            name: true,
            username: true,
            profileImageUrl: true,
          },
        },
      },
      orderBy: { updatedAt: "desc" },
    });

    const myQuestions = await prisma.liveSessionQuestion.findMany({
      where: { sessionId, studentId: userId },
      include: {
        student: {
          select: {
            id: true,
            name: true,
            username: true,
            profileImageUrl: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    return { all: myQuestions, featured };
  }
}

/**
 * Instructor spotlights (features) or marks question as answered
 */
export async function updateQuestionStatus(
  sessionId: number,
  instructorId: number,
  questionId: number,
  status: QuestionStatus
) {
  const session = await prisma.liveSession.findUnique({
    where: { id: sessionId },
  });

  if (!session || session.instructorId !== instructorId) {
    throw new Error("FORBIDDEN: لا تملك صلاحية التحكم في أسئلة هذا البث.");
  }

  // If status is FEATURED, unfeature other questions first so only one is spotlighted at a time
  if (status === QuestionStatus.FEATURED) {
    await prisma.liveSessionQuestion.updateMany({
      where: { sessionId, status: QuestionStatus.FEATURED },
      data: { status: QuestionStatus.NEW },
    });
  }

  const updated = await prisma.liveSessionQuestion.update({
    where: { id: questionId },
    data: { status },
    include: {
      student: {
        select: {
          id: true,
          name: true,
          username: true,
          profileImageUrl: true,
        },
      },
    },
  });

  return updated;
}

/**
 * Get active participants and details for a session
 */
export async function getLiveSessionDetails(sessionId: number, userId: number) {
  const session = await prisma.liveSession.findUnique({
    where: { id: sessionId },
    include: {
      instructor: {
        select: {
          id: true,
          name: true,
          username: true,
          profileImageUrl: true,
        },
      },
      course: {
        select: {
          id: true,
          title: true,
        },
      },
      participants: {
        where: { leftAt: null },
        include: {
          user: {
            select: {
              id: true,
              name: true,
              username: true,
              profileImageUrl: true,
              role: true,
            },
          },
        },
      },
      joinRequests: {
        where: { studentId: userId },
        select: { id: true, status: true },
      },
      allowedStudents: {
        where: { studentId: userId },
        select: { id: true },
      },
    },
  });

  if (!session) return null;

  const isOwner = session.instructorId === userId;
  const userRequest = session.joinRequests[0] ?? null;
  const isPreAllowed = session.allowedStudents.length > 0;

  let joinPermission: "GRANTED" | "PENDING" | "REJECTED" | "REQUIRES_REQUEST" = "GRANTED";

  if (session.type === LiveSessionType.PRIVATE && !isOwner) {
    if (isPreAllowed || userRequest?.status === JoinRequestStatus.ACCEPTED) {
      joinPermission = "GRANTED";
    } else if (userRequest?.status === JoinRequestStatus.PENDING) {
      joinPermission = "PENDING";
    } else if (userRequest?.status === JoinRequestStatus.REJECTED) {
      joinPermission = "REJECTED";
    } else {
      joinPermission = "REQUIRES_REQUEST";
    }
  }

  const speakers = session.participants.filter(
    (p) => p.role === LiveParticipantRole.HOST || p.role === LiveParticipantRole.SPEAKER
  );

  return {
    ...session,
    isOwner,
    joinPermission,
    speakers,
    viewersCount: session.participants.length,
    speakerLimit: MAX_TOTAL_SPEAKERS,
  };
}
