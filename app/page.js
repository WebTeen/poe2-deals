import { DateTime } from "luxon";
import { getDeals } from "@/lib/deals";

export const dynamic = "force-dynamic";

function formatForCN(iso) {
  if (!iso) return "-";
  return DateTime.fromISO(iso).setZone("Asia/Shanghai").toFormat("yyyy-LL-dd HH:mm:ss");
}

export default async function Page() {
  let payload = null;
  let error = "";

  try {
    payload = await getDeals({ trigger: "ssr-page" });
  } catch (err) {
    error = err?.message || "加载失败";
  }

  const deals = payload?.deals || [];
  const meta = payload?.meta || null;

  return (
    <main className="page">
      <header className="hero">
        <h1>PoE2 每日精选折扣</h1>
        <p>
          数据来自 PoE 官方商城 Specials，页面每日按太平洋时间 21:05 自动刷新。
          技能特效默认标记为“需要检查”。
        </p>
      </header>

      <section className="meta-grid">
        <div className="meta-card">
          <span>商品数量</span>
          <strong>{meta?.count ?? deals.length}</strong>
        </div>
        <div className="meta-card">
          <span>最后刷新（北京时间）</span>
          <strong>{formatForCN(meta?.updatedAt)}</strong>
        </div>
        <div className="meta-card">
          <span>下次刷新（北京时间）</span>
          <strong>{formatForCN(meta?.nextRefreshAt)}</strong>
        </div>
      </section>

      {error ? <p className="error">加载失败：{error}</p> : null}

      <section className="grid">
        {deals.map((item) => (
          <a
            key={item.id}
            className="card"
            href={item.detail_url}
            target="_blank"
            rel="noopener noreferrer"
          >
            <div className="image-wrap">
              {item.image ? <img src={item.image} alt={item.name} loading="lazy" /> : <div className="img-fallback">No Image</div>}
            </div>
            <div className="card-content">
              <h2>{item.name}</h2>
              <p className="price">{item.price} Points</p>
              <div className="row">
                <span className="chip">{item.category}</span>
                <span className={item.poe2_status.compatible ? "status safe" : "status risk"}>
                  {item.poe2_status.compatible ? "PoE2 通用" : "需要检查"}
                </span>
              </div>
              {!item.poe2_status.compatible && item.poe2_status.warning ? (
                <p className="warning">{item.poe2_status.warning}</p>
              ) : null}
            </div>
          </a>
        ))}
      </section>
    </main>
  );
}
