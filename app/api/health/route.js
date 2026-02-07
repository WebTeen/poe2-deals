import { getCacheMeta } from "@/lib/deals";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const meta = await getCacheMeta();
  return Response.json({ status: "ok", ...meta });
}
