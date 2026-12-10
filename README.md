> ⚠️ **DEPRECATED / 已作废（2026-12-11）**
>
> 本 skill 的参数与规则基于早期理解，与后来沉淀的 **案例库 + 工程补丁** 不一致，结论会出错。
> 正确来源：本地仓库 `powder-equipment-selector` 的 `models select`（`case-base.json` + `equipment-features.json` + `manual-docx-models.json`）。
> **不要安装、不要引用。**

# workbuddy-powder-skill

WorkBuddy 粉体设备选型 Skill。装上之后，AI 能按七步法给设备选型结论：**一个具体型号 + 一句差在哪**。

## 内容

```
powder-selector/
├── SKILL.md                        七步法主流程
└── references/
    ├── equipment-capability.md     25 族能力/硬度/资格/成本档
    ├── models.md                   332 条型号参数
    ├── selection-rules.md          比能量、口径换算、反模式
    ├── cases.md                    11 个案例 + 7 条被推翻的判断
    └── process-routes.md           湿法/低温干燥两条工艺路线
```

## 能回答什么

- 这个物料该用什么设备？（给型号）
- 这个产量要多大的机器？
- 选型对不对？（例如"MQW10/20/40 对应 50/100/200 kg/h 合不合适"）
- 磨到某个粒度要多少功率？
- 要不要防爆 / 惰性气体 / 陶瓷内衬？

## 安装

### 方式一：GitHub 源（如果国内版支持）

在 WorkBuddy 的「技能」里选「从 GitHub 安装」，填：

```
https://github.com/3698688050-pixel/workbuddy-powder-skill
```

### 方式二：手动导入

1. 下载本仓库
2. 把 `powder-selector/` 整个目录复制到 WorkBuddy 的技能目录
3. 重启 WorkBuddy
4. 在技能列表里确认 `powder-equipment-selector` 已启用

## 数据来源

- 《员工培训手册》第三章 26 张技术参数表（docx 原生解析，非 OCR）
- 第十四章实验室设备、各章「设备特点」段
- 工程/商务确认的 12 条补丁（成本档、蒸汽磨门槛、陶瓷球磨加长、专家 override 等）
- 11 个已定案案例

## 已知缺口

| 缺什么 | 影响 |
|---|---|
| CSM 四族（V/H/VD/HJ）产能 | 任何产能核算只能给"需工程确认" |
| 石臼磨参数 | 湿法方案无法算账 |
| 硬碳/生物质碳实测能耗 | 只能套通用区间 20~60 kWh/t |
| D100→D97 换算系数 | 靠经验 |

这些地方 AI 会明确说"手册没给"，不会编。

## 改规则

`references/` 里全是 Markdown 表格，改完 push 即可。SKILL.md 里的七步顺序不建议动——那是 12 条补丁迭代出来的。
