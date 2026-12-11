# 数据库字段说明（db/engine-db.json）

> 264 KB 单文件。**不要整份读进上下文**，按 key 取。

## 结构

```json
{
  "meta":           计数与版本
  "materials":      { "<物料>": { cat, den, hard, tags, alias, bulk_den, note } }   // 1281
  "models":         [ { family, model, cap:[lo,hi], d97:[lo,hi], kw:[lo,hi], flags } ] // 517
  "families":       { "<族>": { d50, mohs_max, cost_tier, purpose, inert_gas,
                                explosion_proof, low_temp, ceramic_lining, gmp_cip } } // 17
  "units":          { "<单机>": { family, cap_kg_h, d50_um, kw?, anchors?, evidence?, ... } } // 13
  "traits_exclude": { no_iron:[], heat_sensitive:[], fibrous:[], sticky:[] }
  "trait_overrides":{ "<tag>": { removed:[], reason, evidence } }
  "csm_energy":     { by_mohs:[{mohs_max,kwh_t,examples}], by_category:{}, formula }
  "range_semantics":{ note, rules:[] }        // 区间怎么用（降权 vs 排除）
  "expert_overrides", "hardness_exceptions", "process_routes", "quotation_model"
}
```

## 三条最关键的使用纪律

### 0. 查物料先过别名索引

```js
const key = db.alias_index[输入名] ?? 输入名;
const m = db.materials[key];

db.alias_index["萤石"]      // → "萤石粉"
db.alias_index["多孔炭"]    // → "多孔碳"
db.alias_index["LFP"]      // → "磷酸铁锂"
```

**1878 条别名映射。不过这一步就查不到，会误标 unknown。**

### 1. 密度：真密度 vs 堆密度

```js
const m = db.materials["白炭黑"];
m.den        // 2.1  真密度（材质属性）
m.bulk_den   // 0.2  堆密度（体积装填）

// 气流磨产能按堆密度折算（瓶颈是体积流量，不是质量）
const k = (m.bulk_den ?? m.den) / 2.7;
```

**白炭黑用真密度算会把产能高估 10 倍。**

### 2. 区间：推荐范围，不是物理边界

```js
db.range_semantics.rules
// 产能：区间外 1~2 倍可跑（延长工时/分批），2 倍以上才排除
// 粒度：区间外 1~2 倍可跑（试磨），3 倍以上才排除
// 硬度：超上限 1 以内可跑（磨损件升级），2 以上才排除
```

**看到「超出区间」先降权，不要直接排除。**

### 3. 锚点：有实测就用实测

```js
for (const [name, u] of Object.entries(db.units)) {
  if (u.anchors) console.log(name, u.cap_kg_h, u.anchors);
}
// CSM120H   [1,6]    多孔碳 1.5 / 磷酸铁 2.3
// CSM510VD  [500,900] NFPP 566 / 钠电 700
// CSM630VL  [300,700] 硅灰石 520
// MQP03     [1,10]    有机硅 / 萤石 / 磷酸铁锂
// MQW10T    [12,300]  生物质碳 100 / 树脂碳 12.5
```

**锚点比任何比能量系数都可靠。有锚点的机型不要重新估。**

## 典型查询

```js
const db = require("./db/engine-db.json");

// ① 物料画像（十维度第 1/4/5/6 维）
const m = db.materials["萤石"] ?? db.materials[别名];
// → { cat:"非金属矿", den:3.18, hard:4, tags:["hard5"], bulk_den:1.2 }

// ② 族能力
const f = db.families["流化床气流磨"];
// → { d50:[1,25], mohs_max:9, cost_tier:2, low_temp:"standard", ceramic_lining:"optional" }

// ③ 候选型号（跨族，按 cap 查，不按型号号）
db.models
  .filter(r => r.cap && r.cap[1] >= need && r.cap[0] <= need * 4)
  .sort((a,b) => a.cap[1] - b.cap[1]);

// ④ 整族排除
db.traits_exclude["fiber"];      // 生效列表
db.trait_overrides["no_iron"];   // 哪些被推翻、为什么

// ⑤ CSM 产能估算（无手册数据时）
const kw = 37;
const mohs = 4.5;
const row = db.csm_energy.by_mohs.find(r => mohs <= r.mohs_max);
const cap = kw * 1000 / row.kwh_t;   // 37/75*1000 ≈ 493 kg/h
```

## 字段语义

| 字段 | 含义 | 单位 |
|---|---|---|
| `cap` / `cap_kg_h` | 产能区间 [lo, hi] | kg/h（球磨线是 t/h） |
| `d97` / `d50` | 可达粒度区间 | µm |
| `kw` | 电机功率 | kW |
| `den` | **真密度** | g/cm³ |
| `bulk_den` | **堆密度**（气流磨折算用） | g/cm³ |
| `hard` / `mohs_max` | 莫氏硬度 | — |
| `cost_tier` | 0 雷蒙 / 1 机械 / 2 气流 / 3 蒸汽 | — |
| `optional` | 可选用（报价算选配） | — |
| `standard` | 标配 | — |
| `none` | 不可用 | — |
| `unknown` | 无数据（**不能当 none**） | — |
| `anchors` | 实测跑过的物料+产量 | — |
