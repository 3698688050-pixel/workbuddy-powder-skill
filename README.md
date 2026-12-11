# workbuddy-powder-skill

粉体设备选型 Skill。**九步决策树 + 内置数据库 + 九题实战记录。**

## 为什么这个 skill 能复现相同准确度

不是靠"规则写得细"，是靠三样东西同时给了：

| 组成 | 解决什么 |
|---|---|
| `db/engine-db.json`（264 KB） | 参数从哪来——1281 物料 / 517 型号 / 17 族 / 13 单机 |
| `SKILL.md` 九步决策树 | 按什么顺序判断 |
| `references/reasoning-chain.md` | 会在哪摔——九题实战，每题标错点 |
| `references/anti-patterns.md` | 22 条已知错误，逐条对照 |
| `references/db-schema.md` | 字段怎么用（密度/区间/锚点三条纪律） |

**光给规则不够，还得给数据和摔过的坑。**

## 九步决策树

```
① 任务类型      解聚 → 气流磨 ｜ 粉碎 → 往下
② 专用构型      碳材料→MQW10T ｜ 超硬→MQW03T（排在粒度之前）
③ 粒度适配      区间内优先，区间外 1~2 倍降权，3 倍以上才排除
④ 气源门槛      实验室无空压机 → 排除 tier2/3
⑤ 产能估算      有锚点用锚点；无锚点按莫氏分档（45/55/75/110/150 kWh/t）
⑥ 产量匹配      跨族查 cap，不按型号号（03 号在 MQW 是 0.3~1，在 MQP 是 1~10）
⑦ 成本档        tier0 雷蒙 < tier1 机械 < tier2 气流 < tier3 蒸汽
⑧ 配置          nometal/heat/ex/GMP/fiber → 改配置，不排除族
⑨ 台数          先算单台，不够才并联
```

## 五条实测锚点（比任何系数都值钱）

| 机型 | kW | 实测跑过的量 |
|---|---|---|
| CSM120H | 3 | 1.5 / 2.3 kg/h |
| CSM510VD | 42 | 566 / 700 kg/h |
| CSM630VL | 37 | 520 kg/h |
| MQP03 | — | 1.7 / 2.5~4.5 / 10 kg/h |
| MQW10T | — | 12.5 / 100 kg/h |

## 九题实战战绩

**1 对 8 错，但 8 个错落在 8 个不同位置**——这是规则在收敛的证据，不是能力证明。

| # | 物料 | 实际 | 错在哪 |
|---|---|---|---|
| 1 | 多孔碳 1.5 kg/h | CSM120H | 堆密度当门槛 |
| 2 | 磷酸铁 1.3~2.3 | CSM120H | 电池≠气流磨 |
| 3 | 有机硅 0.7 µm | MQP03 | 跨族套型号号 |
| 4 | 钠电 700 kg/h | CSM510VD | 反推比能量 |
| 5 | 白炭黑 28 kg/h | MQW10 | 没识别解聚 |
| 6 | 树脂碳 12.5 | MQW10T | 忽略专用构型 |
| 7 | 磷酸铁锂 0.9 µm | MQP03 | ✓ |
| 8 | 氧化镁 96 | MQW10 | 用估值下结论 |
| 9 | 硅灰石 520 | CSM630VL | d97 当硬边界 |

## 目录

```text
powder-selector/
├── SKILL.md                        九步决策树 + 自检
├── db/
│   ├── engine-db.json              主数据库（264 KB）
│   └── cases.json                  16 条工程确认案例
└── references/
    ├── reasoning-chain.md          九题实战：判断链 + 错点 + 九条规律
    ├── anti-patterns.md            22 条反模式
    ├── db-schema.md                字段说明 + 三条使用纪律
    ├── judgment-table.md           判据总表（用户口径 + 硬约束）
    ├── lessons.md                  比能量 / 成本档 / 报价系数
    ├── selection-dimensions.md     十维度定义
    ├── materials-index.md          1281 物料速查
    ├── cases.md                    案例摘要
    ├── selection-rules.md          规则总表
    ├── reasoning-weights.md        相似度权重（CBR 层）
    ├── equipment-capability.md     族能力 + EO1~EO5
    ├── models.md                   517 型号（人读）
    └── process-routes.md           工艺路线
```

## 安装

GitHub：`https://github.com/3698688050-pixel/workbuddy-powder-skill`

手动：把 `powder-selector/` 复制到技能目录后重启宿主。

## 已知空白

| 缺什么 | 影响 |
|---|---|
| CSM 手册无产能 | 只能按莫氏估（±40%），有锚点才准 |
| CSM-VL 构型 | 手册未收录，用途待确认 |
| 石臼磨参数 | 湿法方案算不了账 |
| 湿法超细设备（0.1~0.5 µm） | 产品线外 |
| D100/D90 → D97 换算 | 经验系数 |
| 案例库仅 16 条 | 新类别覆盖不到 |

## 数据生成

```bash
node gen-db.cjs              # 从主仓库重新生成 engine-db.json
node gen-materials-index.cjs # 重新生成物料速查表
```
