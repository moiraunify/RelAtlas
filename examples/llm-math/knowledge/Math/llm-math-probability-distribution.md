---
relatlas_schema: 2
relatlas_id: llm-math-probability-distribution
title: 概率分布
type: concept
projects:
  - llm_math
connect_to_project: false
demo: false
summary: 定义、形式与推导证明，注明适用条件。
tags:
  - 数学
  - 概率
relations:
  - target: llm-math-probability
    type: part_of
    status: confirmed
    reason: 概率分布属于概率专题。
  - target: llm-math-cdf
    type: related_to
    reason: 分布函数统一表示实随机变量的分布。
    status: confirmed
---

# 概率分布

## 定义
随机变量 $X$ 的分布是它在数值空间上诱导的概率测度：对 Borel 集 $B$，
$$P_X(B)=P(X\in B).$$
分布描述所有取值事件的概率，而不要求保留原始实验细节。不同随机变量可以有相同分布。例如在同一个公平骰子上，$X$ 为点数、$Y=7-X$，二者分布相同，却并非同一个随机变量。离散分布可由概率质量函数表示，绝对连续分布可由密度表示，分布函数则适用于所有实随机变量；并非所有分布都存在密度。
