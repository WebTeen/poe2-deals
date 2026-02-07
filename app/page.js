import { DateTime } from "luxon";
import { getDeals } from "@/lib/deals";

export const dynamic = "force-dynamic";
const CATEGORY_BILINGUAL_FALLBACK = {
  "Stash Tab": "仓库页 / Stash Tab",
  Pet: "宠物 / Pet",
  Portal: "传送门 / Portal",
  "Armour/Back": "护甲/背饰 / Armour/Back",
  "Skill Effect": "技能特效 / Skill Effect",
  Cosmetic: "外观 / Cosmetic"
};

function bi(zh, en) {
  return `${zh} / ${en}`;
}

function formatForCN(iso) {
  if (!iso) return "-";
  return DateTime.fromISO(iso).setZone("Asia/Shanghai").toFormat("yyyy-LL-dd HH:mm:ss");
}

function categoryLabel(item) {
  if (item.category_zh && item.category_en) {
    return bi(item.category_zh, item.category_en);
  }
  return CATEGORY_BILINGUAL_FALLBACK[item.category] || item.category || bi("外观", "Cosmetic");
}

function warningLabel(status) {
  if (!status || status.compatible) return "";
  if (status.warning_zh && status.warning_en) return bi(status.warning_zh, status.warning_en);
  return status.warning || bi("技能特效：请确认 PoE2 是否保留此技能", "Skill effect: verify this skill exists in PoE2.");
}

export default async function Page() {
  let payload = null;
  let error = "";

  try {
    payload = await getDeals({ trigger: "ssr-page" });
  } catch (err) {
    error = err?.message || bi("加载失败", "Failed to load");
  }

  const deals = payload?.deals || [];
  const meta = payload?.meta || null;

  return (
    <main className="page">
      <header className="hero">
        <h1>{bi("PoE2 每日精选折扣", "PoE2 Daily Deals")}</h1>
        <p>
          {bi(
            "数据来自 PoE 官方商城 Specials，页面每日按太平洋时间 21:05 自动刷新。技能特效默认标记为“需要检查”。",
            'Data comes from PoE Specials. The page refreshes daily at 21:05 Pacific Time. Skill effects are marked as "Needs Review" by default.'
          )}
        </p>
      </header>

      <section className="meta-grid">
        <div className="meta-card">
          <span>{bi("商品数量", "Items")}</span>
          <strong>{meta?.count ?? deals.length}</strong>
        </div>
        <div className="meta-card">
          <span>{bi("最后刷新（北京时间）", "Last Refresh (CN Time)")}</span>
          <strong>{formatForCN(meta?.updatedAt)}</strong>
        </div>
        <div className="meta-card">
          <span>{bi("下次刷新（北京时间）", "Next Refresh (CN Time)")}</span>
          <strong>{formatForCN(meta?.nextRefreshAt)}</strong>
        </div>
      </section>

      {error ? <p className="error">{bi("加载失败", "Failed to load")}: {error}</p> : null}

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
              {item.image ? (
                <img src={item.image} alt={item.name} loading="lazy" />
              ) : (
                <div className="img-fallback">{bi("暂无图片", "No Image")}</div>
              )}
            </div>
            <div className="card-content">
              <h2>{item.name}</h2>
              <p className="price">{item.price} {bi("点", "Points")}</p>
              <div className="row">
                <span className="chip">{categoryLabel(item)}</span>
                <span className={item.poe2_status.compatible ? "status safe" : "status risk"}>
                  {item.poe2_status.compatible ? bi("PoE2 通用", "PoE2 Compatible") : bi("需要检查", "Needs Review")}
                </span>
              </div>
              {!item.poe2_status.compatible ? (
                <p className="warning">{warningLabel(item.poe2_status)}</p>
              ) : null}
            </div>
          </a>
        ))}
      </section>
    </main>
  );
}
