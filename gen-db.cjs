// 重新生成 skill 数据库：补实测锚点、堆密度、比能量分档
const fs = require("node:fs");
const path = require("node:path");

const ROOT = "D:\\Craft\\work\\powder-equipment-selector";
const SKILL = "D:\\Craft\\work\\workbuddy-powder-skill\\powder-selector";
const DB = path.join(SKILL, "db");
fs.mkdirSync(DB, { recursive: true });

const feats = JSON.parse(fs.readFileSync(path.join(ROOT, "v2/data/equipment-features.json"), "utf8"));

// ---------- 物料 ----------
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

// 堆密度（实测/行业值，气流磨产能按它折算而不是真密度）
const bulk = {
  多孔碳: 0.3, 白炭黑: 0.2, 二氧化硅: 0.2, 硅微粉: 0.5, 气相白炭黑: 0.08,
  磷酸铁: 0.9, 电池级磷酸铁: 0.9, 磷酸铁锂: 1.0, 磷酸锰铁锂: 1.0,
  硅灰石: 0.5, 氧化镁: 0.9, 轻质氧化镁: 0.25,
  树脂碳: 0.6, 硬碳: 0.7, 生物质碳: 0.35, 石墨烯: 0.1,
  活性炭: 0.4, 炭黑: 0.15, 导电炭黑: 0.12,
  NFPP烧结料: 1.0, 磷酸铁钠: 1.0,
  氟化钙: 1.2, 萤石粉: 1.2,
  氯化钠: 1.2, 三元材料: 1.8, 氮化铝: 1.0, 滑石: 0.6,
};
for (const [k, v] of Object.entries(bulk)) {
  if (materials[k]) materials[k].bulk_den = v;
}

// 别名反向索引：输入“萤石”要能查到“氟化钙”
const alias_index = {};
for (const [name, v] of Object.entries(materials)) {
  alias_index[name] = name;
  for (const a of v.alias ?? []) {
    if (a && !alias_index[a]) alias_index[a] = name;
  }
  // 去后缀，让“萤石粉”能命中“萤石”
  const bare = name.replace(/粉$|料$|微粉$/g, "");
  if (bare !== name && bare.length >= 2 && !alias_index[bare]) alias_index[bare] = name;
}

// ---------- 型号 ----------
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

// ---------- 族 ----------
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

// ---------- 单机 + 实测锚点（2026-12-11 九题验证）----------
const units = {};
for (const [k, v] of Object.entries(feats.units ?? {})) {
  const o = {};
  for (const key of ["family", "cap_kg_h", "d50_um", "note", "inert_gas", "explosion_proof", "low_temp", "ceramic_lining", "gmp_cip", "in_models", "d50_basis"]) {
    if (v[key] !== undefined) o[key] = v[key];
  }
  units[k] = o;
}

const anchors = {
  CSM120H: {
    family: "机械粉碎(空气分级磨)",
    cap_kg_h: [1, 6],
    kw: 3,
    note: "手册未收录；实验室主力小机（盘径 120，H 卧式）",
    ceramic_lining: "optional",
    anchors: ["多孔碳 D50 13 → 1.5 kg/h", "磷酸铁 D50 3~5 → 1.3~2.3 kg/h"],
    evidence: "用户 2026-12-11 两例实测",
  },
  CSM510VD: {
    family: "机械粉碎(空气分级磨)",
    cap_kg_h: [500, 900],
    kw: 42,
    note: "钠电正极主力机型（VD 构型，偏细 1.5~15）",
    ceramic_lining: "standard",
    anchors: ["NFPP D50 12 → 566 kg/h", "钠电正极 D50 3.72 → 700 kg/h"],
    evidence: "用户 2026-12-11 两例实测；42 kW ÷ 0.7 t/h = 60 kWh/t",
  },
  CSM630VL: {
    family: "机械粉碎(空气分级磨)",
    cap_kg_h: [300, 700],
    kw: 37,
    note: "VL 构型（手册未收录，疑为保纤维/粗粉型）；硅灰石用",
    anchors: ["硅灰石 D50 16 / D97 75 → 520 kg/h 单台"],
    evidence: "37 kW ÷ 0.52 t/h = 71 kWh/t（莫氏 4.5 合理）",
  },
  MQP03: {
    family: "圆盘式气流磨",
    cap_kg_h: [1, 10],
    d50_um: [1.5, 45],
    note: "亚微米~2µm 小产量首选；注意 03 号在 MQP 是 1~10，在 MQW 只有 0.3~1",
    anchors: ["有机硅微球 D50 0.7 → 2.5~4.5 kg/h", "萤石 D50 1.6 → 1.7 kg/h", "磷酸铁锂 D50 0.9 → 10 kg/h"],
    evidence: "用户 2026-12-11 三例实测",
  },
  MQW10T: {
    family: "流化床气流磨",
    cap_kg_h: [12, 300],
    d50_um: [1, 25],
    note: "碳材料专用（生物质碳/树脂碳/硬碳）；T = 防爆 + 氮气 + 超细定制",
    anchors: ["生物质碳 D50 7 → 100 kg/h", "树脂碳 D50 7.52 → 12.5 kg/h"],
    evidence: "用户 2026-12-10 / 12-11 两例",
  },
};
Object.assign(units, anchors);

// ---------- 判据修正 ----------
const traits_exclude = JSON.parse(JSON.stringify(feats.traits_exclude ?? {}));
traits_exclude.no_iron = (traits_exclude.no_iron ?? []).filter((f) => f !== "机械粉碎(空气分级磨)");
traits_exclude.heat_sensitive = (traits_exclude.heat_sensitive ?? []).filter((f) => f !== "机械粉碎(空气分级磨)");
const trait_overrides = {
  no_iron: { removed: ["机械粉碎(空气分级磨)"], reason: "CSM 全陶瓷可满足金属零接触", evidence: "NFPP 用 CSM-510VD" },
  heat_sensitive: { removed: ["机械粉碎(空气分级磨)"], reason: "CSM 有低温设计", evidence: "大豆蛋白 CSM-410" },
};

// ---------- 比能量分档（CSM 机械磨，按莫氏）----------
const csm_energy = {
  note: "CSM 类无手册产能，按莫氏分档估；实测反推见 anchors",
  by_mohs: [
    { mohs_max: 3, kwh_t: 45, examples: "碳酸钙、滑石" },
    { mohs_max: 4, kwh_t: 55, examples: "萤石" },
    { mohs_max: 5, kwh_t: 75, examples: "硅灰石、白云石" },
    { mohs_max: 6, kwh_t: 110, examples: "氧化镁、长石" },
    { mohs_max: 9, kwh_t: 150, examples: "高硬度矿物" },
  ],
  by_category: { 电池材料: 130, 食品: 400, 蛋白: 590, 纤维: 200 },
  rule: "先按莫氏查表，品类系数覆盖（电池/食品优先用品类）",
  formula: "cap_kg_h = kw × 1000 / kwh_t",
};

// ---------- 粒度区间的正确用法 ----------
const range_semantics = {
  note: "手册所有区间都是「推荐范围」，不是物理边界。区间外降权，不直接排除。",
  rules: [
    "产能 cap：区间外 1~2 倍可跑（延长工时/分批），2 倍以上才考虑排除",
    "粒度 d97：区间外 1~2 倍可跑（试磨确认），3 倍以上才排除",
    "硬度 mohs：超上限 1 以内可跑（磨损件升级），2 以上才排除",
    "例证：硅灰石 D97 75 用 CSM（标称上限 45，超 1.7 倍）",
    "例证：氯化钠 3.5 kg/h 用 MQW06（标称下限 10，超 2.9 倍）",
  ],
};

const db = {
  meta: {
    note: "skill 内置数据库。字段见 references/db-schema.md",
    generated: new Date().toISOString().slice(0, 10),
    verified_by: "2026-12-11 九题实测校准",
    counts: {
      materials: Object.keys(materials).length,
      models: models.length,
      families: Object.keys(families).length,
      units: Object.keys(units).length,
    },
  },
  materials,
  alias_index,
  models,
  families,
  units,
  traits_exclude,
  trait_overrides,
  csm_energy,
  range_semantics,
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
console.log("units 锚点:", Object.keys(anchors).join(", "));
console.log("bulk_den 覆盖:", Object.keys(materials).filter((k) => materials[k].bulk_den != null).length);
