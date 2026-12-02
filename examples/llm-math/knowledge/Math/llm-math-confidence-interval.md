---
relatlas_schema: 2
relatlas_id: llm-math-confidence-interval
title: 置信区间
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
    reason: 置信区间属于统计专题。
---

# 置信区间

## 定义与例子
置信区间是由样本生成的区间 $C(X)$，其设计要求通常是对所有允许参数满足 $P_\theta(\theta\in C(X))\ge1-\alpha$。独立正态样本且标准差 $\sigma$ 已知时，均值的精确区间为
$$\bar X\pm z_{1-\alpha/2}\frac{\sigma}{\sqrt n}.$$
其中 $z_q$ 是标准正态分布的 $q$ 分位数。由标准化均值服从 $N(0,1)$，取中央概率 $1-\alpha$ 并移项即可推导。覆盖率针对重复抽样的构造方法；观测后参数与区间端点都固定，不能直接解释成该固定区间以某概率包含参数。非正态总体的大样本近似需要另外核对条件。
