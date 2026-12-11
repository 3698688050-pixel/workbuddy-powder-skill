# 内置数据库说明（db/engine-db.json）

> 261 KB，单文件。**不要整份读进上下文**——按 key 取。字段名尽量短，为了体积。

## 结构

```json
{
  "meta":     { "counts": {...} },
  "materials": { "<物料名>": { "cat","den","hard","tags","alias","note" } },   // 1281 条
  "models":    [ { "family","model","cap":[lo,hi],"d97":[lo,hi],"kw":[lo,hi],"flags":[] } ],  // 517 条
  "families":  { "<族名>": { "d50":[lo,hi],"mohs_max","cost_tier","purpose","inert_gas","explosion_proof","low_temp","ceramic_lining","gmp_cip","note" } },  // 17 族
  "units":     { "<单机名>": { "family","cap_kg_h":[lo,hi],"d50_um":[lo,hi],"note", ... } },  // 9 台
  "traits_exclude":  { "no_iron": [...], "heat_sensitive": [...], ... },
  "trait_overrides": { "no_iron": { "removed": [...], "reason", "evidence" } },
  "expert_overrides": { ... },
  "hardness_exceptions": { ... },
  "process_routes": { ... },
  "quotation_model": { ... }
}
```

## 典型查询（agent 照着做）

### 1. 查物料物性（十维度第 1/4/5/6 维）

```js
const db = require("./db/engine-db.json");
const m = db.materials["氯化钠"];
// => { cat:"无机盐", den:2.16, hard:2.5, tags:["agglo"], alias:["食盐","精制盐"] }
```

找不到时：查 `alias` 反查；再找不到标 `unknown`，**不要猜**。

### 2. 查族能力（第二段预分配）

```js
const f = db.families["流化床气流磨"];
// => { d50:[1,25], mohs_max:9, cost_tier:2, low_temp:"standard", ceramic_lining:"optional", ... }
```

### 3. 查候选型号（第三段定档）

```js
db.models
  .filter(r => r.family === "流化床气流磨")
  .filter(r => r.cap && r.cap[1] >= need && r.cap[0] <= need * 3)
  .sort((a, b) => a.cap[1] - b.cap[1])   // cap_max 最小优先
```

### 4. 查整族排除

```js
db.traits_exclude["no_iron"]        // 当前生效列表
db.trait_overrides["no_iron"]       // 哪些被移除、为什么
```

### 5. 查单机补丁（手册没收录的型号）

```js
db.units["MQW10T"]  // 生物质碳专用；T = 定制配置
db.units["三合一实验室粉碎分级机"]
```

### 6. 查专家 override

```js
db.expert_overrides.EO1  // 超硬物料优先气流磨
db.hardness_exceptions   // 哪些族豁免硬度过滤
```

## 字段语义

| 字段 | 含义 | 单位 |
|---|---|---|
| `cap` | 产能区间 [lo, hi] | kg/h（球磨线是 t/h） |
| `cap_basis` | 该产能对应的粒度 | µm |
| `d97` / `d50` | 可达粒度区间 | µm |
| `kw` | 电机功率区间 | kW |
| `den` | **真密度**（不是堆密度） | g/cm³ |
| `hard` / `mohs_max` | 莫氏硬度 | — |
| `cost_tier` | 0 雷蒙 / 1 机械 / 2 气流 / 3 蒸汽 | — |
| `optional` | 可选用（报价算选配） | — |
| `standard` | 标配 | — |
| `none` | 不可用 | — |
| `unknown` | 无数据（**不能当 none**） | — |

## 三条使用纪律

1. **`den` 用真密度**。堆密度差 5 倍会把气流磨型号选错 3 档。
2. **`unknown` ≠ `none`**。`unknown` 是没数据，要问工程；`none` 是真的不能。
3. **`cap_basis` 不为空时**，产能只在该粒度档有效，换粒度要按矩阵重取。
