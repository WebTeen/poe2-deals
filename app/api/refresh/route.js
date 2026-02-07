import { refreshDeals } from "@/lib/deals";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function hasPermission(request) {
  const token = process.env.REFRESH_TOKEN;
  if (!token) return true;

  const requestToken = request.headers.get("x-refresh-token") || "";
  return requestToken === token;
}

export async function POST(request) {
  if (!hasPermission(request)) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }

  try {
    const payload = await refreshDeals("manual-api");
    return Response.json(payload);
  } catch (error) {
    return Response.json(
      {
        error: "refresh failed",
        detail: error?.message || String(error)
      },
      { status: 500 }
    );
  }
}
