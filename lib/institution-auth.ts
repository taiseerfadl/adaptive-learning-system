import { cookies } from "next/headers";
import { verifyAccessToken } from "@/lib/auth/jwt";
import { resolveInstitutionId } from "@/services/institution-service";

export async function getSessionInstitutionId(): Promise<number> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get("accessToken")?.value;
    if (token) {
      const payload = verifyAccessToken(token);
      if (payload && typeof payload.userId === "number") {
        return await resolveInstitutionId(payload.userId);
      }
    }
  } catch {
    // If token is missing, expired, or not verified, fall back gracefully
  }
  return await resolveInstitutionId();
}
