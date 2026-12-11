// 从主数据生成 skill 内置可查数据库（瘦身 + 合并判据 + 落地 2026-12-11 修正）
const fs = require("node:fs");
const path = require("node:path");

const ROOT = "D:\\Craft\\work\\powder-equipment-selector";
const SKILL = "D:\\Craft\\work\\workbuddy-powder-skill\\powder-selector";
const DB = path.join(SKILL, "db");
fs.mkdirSync(DB, { recursive: true });

const feats = JSON.parse(fs.readFileSync(path.join(ROOT, "v2/data/equipment-features.json"), "utf8"));

// ---- 物料 ----
const matsRaw = JSON.parse(fs.readFileSync(path.join(ROOT, "rust-engine/src/data/materials.json"), "utf8"));
const matsArr = Array.isArray(matsRaw) ? matsRaw : Object.values(matsRaw);
const materials = {};
for (const m of matsArr) {
  if (!m || !m.n) continue;
  const o = {};
  if (m.cat) o.cat = m.cat;
  if (typeof m.den === "number") o.den = m.den;
  if (typeof m.hard === "number") o.hard = m.hard;
  if (Array.isArray(m.tags) && m.tags.length) o.tags = m.tags;
  if (Array.isArray(m.alias) && m.alias.length) o.alias = m.alias;
  materials[m.n] = o;
}
for (const [k, v] of Object.entries(feats.extra_materials ?? {})) {
  const clean = {};
  for (const key of ["cat", "den", "hard", "tags", "note"]) if (v[key] !== undefined) clean[key] = v[key];
  materials[k] = { ...(materials[k] ?? {}), ...clean };
}

// ---- 型号 ----
const modelsRaw = JSON.parse(fs.readFileSync(path.join(ROOT, "v2/data/_extract/manual-docx-models.json"), "utf8"));
const models = modelsRaw.map((r) => {
  const o = { family: r.family, model: r.model };
  const cap = r.cap_kg_h && [r.cap_kg_h.min ?? r.cap_kg_h.lo ?? null, r.cap_kg_h.max ?? r.cap_kg_h.hi ?? null];
  if (cap && (cap[0] != null || cap[1] != null)) o.cap = cap;
  if (r.cap_basis_um != null) o.cap_basis = r.cap_basis_um;
  if (r.d97_min_um != null || r.d97_max_um != null) o.d97 = [r.d97_min_um, r.d97_max_um];
  if (r.motor_kw) o.kw = [r.motor_kw.min ?? null, r.motor_kw.max ?? null];
  if (r.flags && r.flags.length) o.flags = r.flags;
  return o;
});

// ---- 族（合并 d50 / 硬度 / 成本）----
const families = {};
for (const [k, v] of Object.entries(feats.families ?? {})) {
  const o = {};
  if (feats.family_d50_um?.[k]) o.d50 = feats.family_d50_um[k];
  const hm = feats.family_hardness_max_mohs?.[k];
  if (hm != null) o.mohs_max = hm;
  const ct = feats.family_cost?.[k];
  if (ct != null) o.cost_tier = typeof ct === "object" ? ct.tier : ct;
  for (const key of ["purpose", "inert_gas", "explosion_proof", "low_temp", "ceramic_lining", "gmp_cip", "note", "min_cap_kg_h", "price"]) {
    if (v[key] !== undefined) o[key] = v[key];
  }
  families[k] = o;
}

// ---- 单机 ----
const units = {};
for (const [k, v] of Object.entries(feats.units ?? {})) {
  const o = {};
  for (const key of ["family", "cap_kg_h", "d50_um", "note", "inert_gas", "explosion_proof", "low_temp", "ceramic_lining", "gmp_cip", "in_models", "d50_basis"]) {
    if (v[key] !== undefined) o[key] = v[key];
  }
  units[k] = o;
}

// ---- 判据修正（2026-12-11 实测，覆盖原表）----
const traits_exclude = JSON.parse(JSON.stringify(feats.traits_exclude ?? {}));
traits_exclude.no_iron = (traits_exclude.no_iron ?? []).filter((f) => f !== "机械粉碎(空气分级磨)");
traits_exclude.heat_sensitive = (traits_exclude.heat_sensitive ?? []).filter((f) => f !== "机械粉碎(空气分级磨)");
const trait_overrides = {
  no_iron: {
    removed: ["机械粉碎(空气分级磨)"],
    reason: "CSM 锤头/齿圈/分级轮/内衬可全陶瓷（氧化铝/氧化锆/碳化硅），满足金属零接触",
    evidence: "手册 CSM 特点段 + NFPP 用 CSM-510VD（2026-12-11 用户确认）",
  },
  heat_sensitive: {
    removed: ["机械粉碎(空气分级磨)"],
    reason: "CSM 有低温设计（低转速 + 冷风），热敏料可做",
    evidence: "大豆蛋白 CSM-410 案例（2026-12-10）",
  },
};

const db = {
  meta: {
    note: "skill 内置可查数据库。字段说明见 references/db-schema.md；判据修正见 trait_overrides",
    generated: new Date().toISOString().slice(0, 10),
    counts: {
      materials: Object.keys(materials).length,
      models: models.length,
      families: Object.keys(families).length,
      units: Object.keys(units).length,
    },
  },
  materials,
  models,
  families,
  units,
  traits_exclude,
  trait_overrides,
  expert_overrides: feats.expert_overrides ?? {},
  hardness_exceptions: feats.hardness_exceptions ?? {},
  family_hardness_note: feats.family_hardness_note ?? {},
  process_routes: feats.process_routes ?? {},
  process_route_rule: feats.process_route_rule ?? {},
  quotation_model: feats.quotation_model ?? {},
};

fs.writeFileSync(path.join(DB, "engine-db.json"), JSON.stringify(db, null, 1), "utf8");
const st = fs.statSync(path.join(DB, "engine-db.json"));
console.log("engine-db.json", (st.size / 1024).toFixed(0), "KB");
console.log("counts", JSON.stringify(db.meta.counts));
console.log("family 流化床气流磨:", JSON.stringify(families["流化床气流磨"]));
console.log("no_iron now:", JSON.stringify(traits_exclude.no_iron));
