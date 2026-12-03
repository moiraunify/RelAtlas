---
relatlas_schema: 2
relatlas_id: llm-math-estimator
title: 估计量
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
    reason: 估计量属于统计专题。
  - target: llm-math-point-estimation
    type: related_to
    reason: 估计量观测后的取值形成点估计结果。
    status: confirmed
  - target: llm-math-unbiasedness
    type: related_to
    reason: 无偏性评价估计量的期望是否等于目标参数。
    status: confirmed
---

# 估计量

## 定义
为估计目标参数或其函数 $\tau(\theta)$，选取统计量
$$\widehat\tau=T(X_1,\ldots,X_n).$$
抽样前它是随机变量，观测后的 $T(x_1,\ldots,x_n)$ 是具体估计值。例如样本均值可估计总体均值，样本比例可估计 Bernoulli 参数。不同估计量可能具有不同偏差、方差、均方误差和大样本性质；这些性质必须在指定模型与抽样假设下讨论。估计量不是未知参数本身，也不一定落在每次抽样都接近真值的位置。
