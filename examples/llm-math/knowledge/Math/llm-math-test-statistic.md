---
relatlas_schema: 2
relatlas_id: llm-math-test-statistic
title: 检验统计量
type: concept
projects:
  - llm_math
connect_to_project: false
demo: false
summary: 定义、形式与推导证明，注明适用条件。
tags:
  - 数学
  - 统计
relations:
  - target: llm-math-statistics
    type: part_of
    status: confirmed
    reason: 检验统计量属于统计专题。
  - target: llm-math-p-value
    type: supports
    reason: 统计量及预先指定的极端方向确定尾部概率。
    status: confirmed
---

# 检验统计量

## 概念与例子
检验统计量是用于衡量样本与零假设相容程度的统计量。对独立正态样本、已知 $\sigma$，检验均值 $\mu=\mu_0$ 可取
$$Z=\frac{\sqrt n(\bar X-\mu_0)}{\sigma},\qquad Z\mid H_0\sim N(0,1).$$
由样本均值的正态抽样分布直接标准化得到。单侧上尾检验使用大的 $Z$ 作为反对零假设的证据；双侧检验则通常使用大的 $|Z|$。这里 $\mu_0$ 是事先指定的常数，因此该统计量可计算。若方差未知或样本不满足假设，参考分布需要相应调整。
