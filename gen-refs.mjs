import fs from "node:fs";

const ROOT = "D:\\Craft\\work\\powder-equipment-selector\\v2";
const models = JSON.parse(fs.readFileSync(`${ROOT}\\data\\_extract\\manual-docx-models.json`, "utf8"));
const feats = JSON.parse(fs.readFileSync(`${ROOT}\\data\\equipment-features.json`, "utf8"));

const OUT = "D:\\Craft\\work\\workbuddy-powder-skill\\powder-selector\\references";
fs.mkdirSync(OUT, { recursive: true });

const trim = (v) => String(v).replace(/\.00$/, "").replace(/(\.\d)0$/, "$1");
const cap = (r) => {
  const c = r.cap_kg_h;
  if (!c || (c.min == null && c.max == null)) return "?";
  if (r.cap_basis_um != null) return `${trim(c.max ?? c.min)}@D${trim(r.cap_basis_um)}`;
  if (c.min != null && c.max != null && c.min === c.max) return trim(c.min);
  return `${trim(c.min ?? "?")}~${trim(c.max ?? "?")}`;
};
const d97 = (r) =>
  r.d97_min_um != null && r.d97_max_um != null ? `${trim(r.d97_min_um)}~${trim(r.d97_max_um)}` : "-";

// ---------- equipment-capability.md ----------
const L = [];
L.push("# 设备族能力表（25 族）\n");
L.push("> 数据源：员工培训手册 docx 原生解析 + 工程/商务口述补丁。");
L.push("> `成本档`：0 雷蒙磨 / 1 机械类无高压气源 / 2 气流磨需空压机 / 3 蒸汽磨需锅炉。\n");
L.push("| 族 | D50 能力 µm | 硬度上限 | 成本档 | 惰性气体 | 防爆 | 低温 | 陶瓷 | GMP | 备注 |");
L.push("|---|---|---|---|---|---|---|---|---|---|");
const fams = Object.keys(feats.families);
fams.sort((a, b) => (feats.family_cost?.[a]?.tier ?? 2) - (feats.family_cost?.[b]?.tier ?? 2));
for (const f of fams) {
  const F = feats.families[f];
  const d50 = feats.family_d50_um?.[f];
  const hard = feats.family_hardness_max_mohs?.[f];
  const tier = feats.family_cost?.[f]?.tier ?? 2;
  const y = (v) => (v === "standard" ? "标配" : v === "optional" ? "可选" : v === "none" ? "—" : "?");
  L.push(
    `| ${f} | ${d50 ? d50.join("~") : "?"} | ${hard ?? "未标"} | ${tier} | ${y(F.inert_gas)} | ${y(F.explosion_proof)} | ${y(F.low_temp)} | ${y(F.ceramic_lining)} | ${y(F.gmp_cip)} | ${(F.note ?? "").replace(/\|/g, "/")} |`,
  );
}
L.push("\n## 物料特性 → 整族排除\n");
for (const [k, arr] of Object.entries(feats.traits_exclude ?? {})) {
  L.push(`- **${k}**：排除 ${arr.join("、")}`);
}
L.push("\n## 专家 override（推翻手册限制）\n");
for (const o of feats.expert_overrides ?? []) {
  L.push(`- **${o.id}** ${o.claim}（依据：${o.basis}；与手册冲突：${o.conflicts_with ?? "-"}）`);
}
fs.writeFileSync(`${OUT}\\equipment-capability.md`, L.join("\n") + "\n", "utf8");

// ---------- models.md ----------
const M = [];
M.push("# 型号库（332 条，按族分组）\n");
M.push("> 格式：`型号 | 产能 kg/h | D97 µm | 功率 kW`。产能带 `@D` 表示该粒度档下的产能。");
M.push("> 产能 `?` = 手册未给，需工程确认。\n");
const byFam = new Map();
for (const r of models) {
  if (r.flags?.includes("unit_unverified")) continue;
  if (!byFam.has(r.family)) byFam.set(r.family, []);
  byFam.get(r.family).push(r);
}
for (const [fam, list] of [...byFam.entries()].sort((a, b) => b[1].length - a[1].length)) {
  M.push(`\n## ${fam}（${list.length}）\n`);
  M.push("```");
  for (const r of list) {
    M.push(`${String(r.model).padEnd(12)} ${cap(r).padEnd(18)} ${d97(r).padEnd(12)} ${r.motor_kw?.raw ?? "-"}`);
  }
  M.push("```");
}
// 无参数表的单机
M.push("\n## 单机（手册无参数表，来自特性段/工程口述）\n");
for (const [name, u] of Object.entries(feats.units ?? {})) {
  const c = u.cap_kg_h;
  M.push(
    `- **${name}**：产能 ${c ? c.join("~") + " kg/h" : "?"}；D50 ${u.d50_um ? u.d50_um.join("~") : "?"}；${u.note ?? ""}`,
  );
}
fs.writeFileSync(`${OUT}\\models.md`, M.join("\n") + "\n", "utf8");

// ---------- process-routes.md ----------
const R = [];
R.push("# 工艺路线（非单机方案）\n");
R.push(feats.process_route_rule ?? "");
R.push("");
for (const r of feats.process_routes ?? []) {
  R.push(`## ${r.id} ${r.name}\n`);
  R.push(`- 步骤：${r.steps.join(" → ")}`);
  R.push(`- 温度上限：${r.temp_limit_c}℃`);
  R.push(`- 优点：${r.pros}`);
  R.push(`- 代价：${r.cons}`);
  R.push(`- 设备：${r.equipment.join("、")}`);
  R.push(`- 依据：${r.evidence}\n`);
}
fs.writeFileSync(`${OUT}\\process-routes.md`, R.join("\n") + "\n", "utf8");

console.log("generated:", fs.readdirSync(OUT).map((f) => `${f} ${(fs.statSync(`${OUT}\\${f}`).size / 1024).toFixed(1)}KB`).join(", "));
