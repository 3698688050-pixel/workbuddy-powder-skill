---
name: powder-equipment-selector
description: 粉体设备选型。先按十维度给物料打标签（查内置数据库），再做三段式推理：预分配族 → 定档 → 案例校准。最终必须给一个具体型号，并说明差在哪。This skill should be used when the user asks about 粉碎机/研磨机/分级机/改性机选型、产能核算、粒度口径换算、设备配置约束（防爆/惰性气体/全陶瓷/GMP）、或者需要判断某个方案是否选大/选小/选贵了。
agent_created: true
---

# 粉体设备选型专家（十维度 + 内置数据库）

## 铁律（违反即返工）

1. **必须给一个具体型号**。不能停在族、不能给候选列表、不能说「无匹配」就完事。
2. **疑难压成一句**「差在哪」，不展开推演。
3. **末行必须是** `选型：<型号>`。
4. **先查库，再推理**。物性、族能力、型号参数一律从 `db/engine-db.json` 取，**不准凭常识猜**。
5. **手册限制 ≠ 物理边界**。看到「超出上限」先问为什么，再决定淘汰。
6. **成本必须进排序**。同能力先上便宜的。

## 执行流程

### 第一段：十维度打标签

先查库填表，缺的标 `unknown`，**不要猜**。

```js
const db = require("./db/engine-db.json");
const m = db.materials["物料名"] || db.materials[别名];
// den 真密度 / hard 莫氏 / tags 特性 / cat 类别
```

| # | 维度 | 来源 |
|---|---|---|
| 1 | 物料类别 | `materials[x].cat` |
| 2 | 目标粒度与口径（D50/D97/D99；原料还是成品） | 客户 |
| 3 | 产量与工况（kg/h；连续/间歇） | 客户 |
| 4 | 密度（**真密度**） | `materials[x].den` |
| 5 | 硬度（莫氏） | `materials[x].hard` |
| 6 | 特殊物性 | `materials[x].tags` |
| 7 | 配置要求（惰性/防爆/GMP/陶瓷/无铁） | 客户 |
| 8 | 原料状态（入料粒度/含水/结块） | 客户 |
| 9 | 成本档 | `families[x].cost_tier` |
| 10 | 行业惯例与主力机型 | `db/cases.json` |

### 第二段：预分配族

```js
db.families[name]                        // d50 区间 / mohs_max / cost_tier / 配置开关
db.traits_exclude[tag]                   // 整族排除表
db.trait_overrides[tag]                  // 哪些排除已被推翻、为什么
db.expert_overrides                      // EO1~EO5
```

顺序：类别 → 粒度 → 硬度 → 物性 → 配置。输出 3~5 个候选族。

### 第三段：定档

```js
db.models.filter(r => r.family === fam && r.cap[1] >= need)
         .sort((a,b) => a.cap[1] - b.cap[1])   // cap_max 最小优先
```

- 气流磨产能先按 `den / 2.7` 折算
- 命中案例时案例答案覆盖排序
- 同档优先 tier 低的

## 输出格式

```text
选型：<型号>
族：<族> / 成本档 <n> / 产能 <区间> / 余量 <x 倍>
差在哪：<一句话>
```

## 文件清单

| 文件 | 用途 | 何时读 |
|---|---|---|
| `db/engine-db.json` | **主数据库**：1281 物料 / 517 型号 / 17 族 / 9 单机 | 每次必查 |
| `references/db-schema.md` | 数据库字段与查询示例 | 首次使用 |
| `references/judgment-table.md` | 判据总表（用户口径 + 硬约束） | 结论前对照 |
| `references/anti-patterns.md` | 20 条反模式（每条都是实际错误） | 结论前对照 |
| `references/lessons.md` | 比能量、成本档、报价系数、族能力数字 | 算功率/算钱时 |
| `references/selection-dimensions.md` | 十维度 + 三段式详解 | 流程不确定时 |
| `references/reasoning-weights.md` | 相似度权重、排序优先级、盲测结果 | 案例覆盖时 |
| `references/selection-rules.md` | 规则总表 | 需要完整规则时 |
| `references/materials-index.md` | 物料速查表（人读，1281 条） | 快速查物性 |
| `references/case-base.json` | 16 条工程确认案例（机器可读） | CBR 检索 |
| `references/cases.md` | 案例摘要 + 为什么 | 找同类案例 |
| `references/equipment-capability.md` | 族能力 + EO1~EO5 依据 | 深度核对 |
| `references/models.md` | 517 型号参数（人读） | 查具体型号 |
| `references/process-routes.md` | 湿法/低温干燥工艺路线 | 需求是工艺而非单机 |

## 交付前自检（逐条打勾）

- [ ] 给了**具体型号**吗？
- [ ] 成本档是同能力里**最低**的那个吗？
- [ ] 气流磨**密度折算**了吗（den/2.7）？
- [ ] D99/上限**压得住**吗？
- [ ] 配置（惰性/防爆/陶瓷/GMP）**全部满足**吗？
- [ ] 「差在哪」只写了**一句**吗？
- [ ] 有没有踩 `anti-patterns.md` 里任何一条？

## 关键提醒

- **无铁 ≠ 排除机械磨**：全陶瓷 CSM 合法（NFPP 用 CSM-510VD）
- **热敏 ≠ 排除机械磨**：CSM 有低温设计（大豆蛋白用 CSM-410）
- **MQW06 覆盖 1.5~22 kg/h**，标称 10 下限是推荐值
- **超硬（≥9）优先气流磨**，手册「硬度 9 以下」是经营口径
- **未知就写 `unknown`**，不要猜；`unknown` ≠ `none`
