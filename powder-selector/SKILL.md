# 粉体设备选型（引擎优先）

## 第一件事：调引擎

```powershell
cd powder-selector\engine

.\models.exe select --material 氯化钠 --d50 7 --cap 3.5
.\models.exe select --material 三元材料 --d50 3.5 --cap 22 --trait nometal
.\models.exe select --material 白炭黑 --d50 7 --cap 28
.\models.exe find --d97 10 --cap 500
.\models.exe get MQW06
.\models.exe list --family 流化床气流磨
```

`run.cmd` 是包装（等价，需在本目录内调用）。
**中文路径下的坑：`cmd /c run.cmd ...` 会丢参数，直接调 `models.exe` 更可靠。**

**引擎（1.9 MB，零依赖，自包含 2.4 MB）会给你：**

```
选型：MQW06
  族：流化床气流磨 / 成本档 2 / 产能 8~24 / 余量 6.9×
  参考案例：C14 氯化钠（相似 0.84）
  能力相当：MQW03（标称 0.24~0.8，需延长/分批）、MQW10（16~240，产能差 10×）
  —— 粒度区间交叉且产能相近，实验室/小批量按机台可用性挑
```

**引擎的准确度（2026-12-11 实测）：**

| 测试集 | 型号级 | 族级 |
|---|---:|---:|
| 16 条工程案例 | **81%** | **100%** |
| 实验室实测九题 | 0% | 40% |

**九题 0% 不是引擎的错**——那些答案是「当时厂里哪台空着」，引擎不知道库存。它算的是技术最优。

## 第二件事：判断排期

引擎给「能力相当」列表，**在这几台里按机台可用性挑**，不必死守首选。

```
引擎说：MQW06 首选，MQW03/MQW10 能力相当
现实里：MQW06 被占 → 用 MQW10（产能差 10 倍但能跑）
```

**技术选型归引擎，排期归人。** 这两件事不要混。

## 引擎给不了答案时，才用下面的推理链

九步决策树（详细见 `references/reasoning-chain.md`）：

```
① 任务类型      解聚 → 气流磨 ｜ 粉碎 → 机械磨
② 专用构型      碳材料→MQW10T ｜ 超硬→MQW03T
③ 粒度适配      区间外 1~2 倍降权，3 倍以上才排除
④ 气源门槛      实验室无空压机 → 排除 tier2/3
⑤ 产能估算      有锚点用锚点；无锚点按莫氏分档（45/55/75/110/150 kWh/t）
⑥ 产量匹配      跨族查 cap，不按型号号
⑦ 成本档        先便宜的，但过配 10 倍没意义
⑧ 配置          nometal/heat/ex/fiber 只改配置，不排除族
⑨ 台数          先算单台，不够才并联
```

## 铁律

1. **必须给具体型号**，不能停在族、不能只给候选
2. **末行** `选型：<型号>`，加一句 `差在哪：`
3. **先调引擎，再靠推理**。引擎覆盖的物料不要自己算
4. **手册区间是推荐范围，不是物理边界**（`range_semantics`）
5. **不准编细节**。没有的型号就说「手册未收录」

## 五条实测锚点（引擎里已有）

| 机型 | kW | 实测跑过的量 |
|---|---|---|
| CSM120H | 3 | 1.5 / 2.3 kg/h |
| CSM510VD | 42 | 566 / 700 kg/h（60 kWh/t） |
| CSM630VL | 37 | 520 kg/h（71 kWh/t） |
| MQP03 | — | 1.7 / 2.5~4.5 / 10 kg/h |
| MQW10T | — | 12.5 / 100 kg/h |

## 文件索引

| 文件 | 用途 |
|---|---|
| `engine/run.cmd` | **首选**：调引擎 |
| `references/engine-notes.md` | **引擎能力 + 为什么会在某些题上「错」+ 怎么配合** |
| `references/lab-case-log.md` | 九题实验室实测原始记录 |
| `references/blind-test-report.md` | 盲测报告（含 0% 的解释） |
| `references/data-provenance.md` | **实验室数据的性质**（为什么答案受库存影响） |
| `references/cases-vs-rules.md` | 案例 vs 规则的对照实验 |
| `references/reasoning-chain.md` | 九步决策树 + 九题错点定位 |
| `references/anti-patterns.md` | 22 条反模式 |
| `references/db-schema.md` | 字段定义 + 三条硬纪律 |
| `references/judgment-table.md` | 判据总表 |
| `references/lessons.md` | 比能量 / 成本档 / 报价系数 |
| `references/materials-index.md` | 1281 物料速查 |
| `db/engine-db.json` | 供 agent 直接查的合并视图（别名索引 1878 条） |

## 交付前自检

- [ ] 调用引擎了吗？（覆盖的物料别自己算）
- [ ] 给了具体型号吗？
- [ ] 密度折算用堆密度了吗？
- [ ] 锚点和估值分开标了吗？
- [ ] 区间外的是降权还是排除？有没有把标称当硬边界？
- [ ] 台数算了吗？
- [ ] 「差在哪」只写了一句吗？
