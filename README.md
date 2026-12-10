# workbuddy-powder-skill

粉体设备选型 Skill（2026-12-11 重构版）。

这版不再用旧的“七步法硬推”，而是改成：

- **十维度打标签**
- **三段式推理**（打标签 → 预分配族 → 定档）
- **案例库 + 规则双引擎**
- **显式权重**（相似度、排序、阈值全部写明）

仓库目标不是做报价器，而是把已经验证过的**推理规则、推理权重、案例校准逻辑**打包成可复用 skill。

## 目录

```text
powder-selector/
├── SKILL.md
└── references/
    ├── selection-dimensions.md   十维度与三段式流程
    ├── reasoning-weights.md      相似度权重、阈值、排序优先级
    ├── selection-rules.md        当前生效的规则总表
    ├── case-base.json            16 条工程确认案例（机器可读）
    ├── cases.md                  案例摘要（人读）
    ├── equipment-capability.md   设备族能力与排除表
    ├── models.md                 型号库摘要
    └── process-routes.md         工艺路线补充
```

## 当前框架

### 第一段：十维度打标签
1. 物料类别
2. 目标粒度与口径
3. 产量与工况
4. 密度
5. 硬度
6. 特殊物性
7. 配置要求
8. 原料状态
9. 成本档
10. 行业惯例与主力机型

### 第二段：预分配族
- 类别定默认族
- 粒度砍掉做不到的
- 硬度砍掉超限的
- 物性砍掉机理冲突的
- 配置要求砍掉满足不了的

### 第三段：定档
- 气流磨按 `den / 2.7` 做密度折算
- 选 **cap_max 最小但能覆盖需求** 的型号
- 同条件优先低成本档
- 命中案例时，案例答案覆盖排序

## 盲测结果（16 条工程确认案例）

| 模式 | 型号级 | 族级 |
|---|---:|---:|
| 纯规则（1~9 维） | 19% | 38% |
| 全量（1~10 维） | 56% | 100% |

结论很清楚：

- **规则负责“能不能”**
- **案例决定“用哪个”**

## 适用范围

适合回答：
- 这个物料该用什么设备
- 某个产量该上多大型号
- 粒度、产能、纯度、防爆这些约束会把哪些族排掉
- 现有选型是否明显偏大、偏小、偏贵

不适合：
- 商务报价
- 交期承诺
- 非手册范围的定制结构设计

## 数据来源

- `powder-equipment-selector` 本地规则与案例库
- `case-base.json` 16 条工程确认案例
- `equipment-features.json` 的设备能力、成本档、单机补丁
- 手册 docx 抽取的型号参数

## 安装

### GitHub 安装

```text
https://github.com/3698688050-pixel/workbuddy-powder-skill
```

### 手动导入

把 `powder-selector/` 整个目录复制到技能目录后重启宿主。

## 注意

这个 skill 现在是**规则包 + 权重包 + 案例包**。

如果后续规则更新，只要同步这几个文件：
- `references/selection-dimensions.md`
- `references/reasoning-weights.md`
- `references/selection-rules.md`
- `references/case-base.json`
