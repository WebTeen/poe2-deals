import { getDeals } from "@/lib/deals";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const forceRefresh = searchParams.get("force") === "1";

  try {
    const payload = await getDeals({
      forceRefresh,
      trigger: forceRefresh ? "api-force" : "api"
    });

    return Response.json(payload, {
      headers: {
        "cache-control": "no-store"
      }
    });
  } catch (error) {
    return Response.json(
      {
        error: "抓取失败",
        detail: error?.message || String(error)
      },
      { status: 500 }
    );
  }
}
