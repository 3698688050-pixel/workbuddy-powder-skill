// 生成人读版物料速查表（references/materials-index.md）
const fs = require("node:fs");
const db = JSON.parse(fs.readFileSync("D:\\Craft\\work\\workbuddy-powder-skill\\powder-selector\\db\\engine-db.json", "utf8"));

const rows = Object.entries(db.materials)
  .filter(([, v]) => v.den != null && v.hard != null)
  .map(([n, v]) => ({ n, ...v }));

const byCat = {};
for (const r of rows) {
  const c = r.cat || "未分类";
  (byCat[c] ??= []).push(r);
}

// 类别优先级
const order = ["电池材料", "超硬", "磨料", "碳材料", "医药", "食品", "颜料", "无机盐", "化工", "非金属矿", "金属", "陶瓷"];
const cats = Object.keys(byCat).sort((a, b) => {
  const ia = order.indexOf(a), ib = order.indexOf(b);
  return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
});

let out = `# 物料速查表（按类别）

> 自动生成，节选自 \`db/engine-db.json\`（共 ${Object.keys(db.materials).length} 条）。
> 查不到完整数据库时，用这张表；表里没有的，去 db 里按名字/别名搜。
> **den 是真密度**（气流磨按它折算产能）；\`tags\` 见 \`db-schema.md\`。

`;

for (const c of cats) {
  const list = byCat[c].sort((a, b) => a.n.localeCompare(b.n, "zh"));
  out += `## ${c}（${list.length}）\n\n| 物料 | 密度 g/cm³ | 莫氏 | tags | 别名 |\n|---|---:|---:|---|---|\n`;
  for (const r of list) {
    out += `| ${r.n} | ${r.den} | ${r.hard} | ${(r.tags ?? []).join(" ") || "-"} | ${(r.alias ?? []).slice(0, 3).join(" / ") || "-"} |\n`;
  }
  out += "\n";
}

out += `## tags 含义

| tag | 含义 | 影响 |
|---|---|---|
| heat / heat_sensitive | 热敏 | 排除锤式/针盘/涡流/振动磨/球磨线；CSM 可（低温设计） |
| moist / hygroscopic | 吸湿 | 必须闭路除湿（露点 ≤ -20℃） |
| ex / explosive | 可燃粉尘 | ATEX + 静电接地 + 除尘 |
| nometal / no_iron | 怕金属污染 | 全陶瓷（CSM/气流磨均可）；**不等于排除机械磨** |
| sticky | 粘 | 排除锤式（糊筛）；流化床有结团风险 |
| fiber / fibrous | 纤维状 | 排除锤式/流化床/圆盘式气流磨 |
| hard5 | 高硬度（≥5） | 排除 CSM |
| agglo | 易团聚 | 需打散/分散预处理 |
| static | 易起静电 | 接地 + 惰性 |
| corr | 腐蚀性 | 316L / 非金属接触件 |
| oxid | 易氧化 | 惰性气体闭路 |
| wet | 湿料（含水 >2%） | 干燥与粉碎分段 |
`;

fs.writeFileSync("D:\\Craft\\work\\workbuddy-powder-skill\\powder-selector\\references\\materials-index.md", out, "utf8");
console.log("materials-index.md", (Buffer.byteLength(out) / 1024).toFixed(0), "KB,", rows.length, "materials in", cats.length, "categories");
