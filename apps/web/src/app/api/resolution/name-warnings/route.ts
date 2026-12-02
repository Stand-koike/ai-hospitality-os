import { findSimilarNameWarnings } from "@/lib/resolution/name-warnings";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const guestName = url.searchParams.get("guestName") ?? "";
  const guestNameKana = url.searchParams.get("guestNameKana") ?? "";
  const email = url.searchParams.get("email");
  const phone = url.searchParams.get("phone");

  if (!guestName.trim()) {
    return Response.json({ warnings: [] });
  }

  const warnings = findSimilarNameWarnings(
    guestName,
    email,
    phone,
    [],
    guestNameKana.trim() || null,
  );
  return Response.json({ warnings });
}