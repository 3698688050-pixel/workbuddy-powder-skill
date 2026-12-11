# workbuddy-powder-skill

粉体设备选型 Skill（2026-12-11）。

**十维度打标签 → 三段式推理 → 案例校准，配一个内置可查数据库。**

## 为什么不只是一份 markdown

选型失败的真正原因不是"流程不清"，是**参数不在**：物料真密度错 1 档，气流磨型号能错 3 档。

所以这个 skill 除了规则文档，还打包了：

- `db/engine-db.json` — 1281 条物料物性 / 517 条型号 / 17 族能力 / 9 台单机补丁（261 KB）
- `references/materials-index.md` — 1281 条物料速查表（人读）
- `references/judgment-table.md` — 判据总表，每条都对应一次实际错误
- `references/anti-patterns.md` — 20 条反模式

**agent 不用猜，去查。**

## 目录

```text
powder-selector/
├── SKILL.md                        执行流程 + 交付自检
├── db/
│   ├── engine-db.json              主数据库（261 KB）
│   └── cases.json                  16 条案例（机器可读）
└── references/
    ├── db-schema.md                字段说明 + 查询示例
    ├── judgment-table.md           判据总表
    ├── anti-patterns.md            20 条反模式
    ├── lessons.md                  比能量 / 成本档 / 报价系数
    ├── selection-dimensions.md     十维度 + 三段式详解
    ├── reasoning-weights.md        相似度权重 / 排序优先级
    ├── selection-rules.md          规则总表
    ├── materials-index.md          物料速查（1281 条）
    ├── case-base.json / cases.md   案例
    ├── equipment-capability.md     族能力 + EO1~EO5
    ├── models.md                   517 型号（人读）
    └── process-routes.md           工艺路线
```

## 十维度

| # | 维度 | 数据源 |
|---|---|---|
| 1 | 物料类别 | `materials[x].cat` |
| 2 | 目标粒度与口径（D50/D97/D99；原料 or 成品） | 客户 |
| 3 | 产量与工况 | 客户 |
| 4 | 密度（**真密度**） | `materials[x].den` |
| 5 | 硬度（莫氏） | `materials[x].hard` |
| 6 | 特殊物性（热敏/吸湿/易爆/粘/片状） | `materials[x].tags` |
| 7 | 配置要求（惰性/防爆/GMP/陶瓷/无铁） | 客户 |
| 8 | 原料状态（入料/含水/结块） | 客户 |
| 9 | 成本档（tier 0~3） | `families[x].cost_tier` |
| 10 | 行业惯例与主力机型 | 案例库 |

## 三段式

```text
① 打标签    查库填 10 个维度，缺的标 unknown
② 预分配族  类别 → 粒度 → 硬度 → 物性 → 配置，剩 3~5 个族
③ 定档      密度折算 → 最小可覆盖型号 → 成本档 → 案例覆盖
```

## 盲测（16 条工程确认案例，三档）

| 模式 | 型号级 | 族级 | 性质 |
|---|---:|---:|---|
| 全量（含自身案例） | 56% | 100% | 训练集成绩，虚高 |
| **留一法（真实泛化）** | **19%** | **38%** | 把测试案例从库里拿掉 |
| 纯规则（无案例） | 19% | 38% | 规则上限 |
| 只拿 db 的 agent | 19% | 25% | 别的 agent 真实水平 |

**真实水平是 19% / 38%，不是 100%。**

上面那个 100% 是记忆泄漏——全量模式测的就是案例库自己。留一法一经启用就掉到 38%。

**留一法 38% = 纯规则 38%**，说明 16 条案例彼此不相似，泛化时贡献为 0：案例库只在「遇到完全相同的物料」时才兑现价值。

要提上去，案例库必须**成组扩充**（每个主要类别 ≥5 条同族案例），不是每类放一条。

## 安装

GitHub：

```text
https://github.com/3698688050-pixel/workbuddy-powder-skill
```

手动：把 `powder-selector/` 整个目录复制到技能目录后重启宿主。

## 已知空白

| 缺什么 | 影响 |
|---|---|
| CSM 四族手册无产能 | 按比能量估，误差可能 2 倍 |
| 石臼磨无参数 | 湿法方案算不了账 |
| 湿法超细设备（0.1~0.5 µm） | 手册产品线里没有 |
| D100/D90 → D97 换算 | 靠经验 |
| 案例库仅 16 条 | 新类别覆盖不到 |

这些地方 skill 会明确说"手册没给"，不会编。
