import { NextResponse } from "next/server";
import { authenticateInstructorSession } from "@/lib/auth/instructor-guard";
import { isCloudflareStreamConfigured } from "@/lib/video/video-hosting";

export const runtime = "nodejs";

export async function GET() {
  const auth = await authenticateInstructorSession();
  if ("error" in auth && auth.error) return auth.error;

  const configured = isCloudflareStreamConfigured();
  const missingEnvKeys: string[] = [];
  if (!process.env.CLOUDFLARE_ACCOUNT_ID?.trim())
    missingEnvKeys.push("CLOUDFLARE_ACCOUNT_ID");
  if (!process.env.CLOUDFLARE_API_TOKEN?.trim())
    missingEnvKeys.push("CLOUDFLARE_API_TOKEN");

  return NextResponse.json({
    success: true,
    data: {
      configured,
      missingEnvKeys,
    },
  });
}
