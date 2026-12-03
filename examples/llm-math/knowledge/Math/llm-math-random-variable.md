---
relatlas_schema: 2
relatlas_id: llm-math-random-variable
title: 随机变量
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
    reason: 随机变量属于概率专题。
  - target: llm-math-probability-distribution
    type: related_to
    reason: 随机变量将原概率测度推送为取值空间上的分布。
    status: confirmed
---

# 随机变量

## 定义
实随机变量是从样本空间到实数的可测函数 $X:\Omega\to\mathbb R$；等价地，对每个实数 $t$，集合 $\{\omega:X(\omega)\le t\}$ 都是事件。
$$P(X\le t)=P\bigl(\{\omega:X(\omega)\le t\}\bigr).$$
随机性来自抽取的结果 $\omega$，函数规则本身固定。例如掷两枚硬币，$X$ 可定义为正面数量，取值为 $0,1,2$。随机变量 $X$、观察值 $x$ 与具体样本结果是不同对象；多个样本结果可以给出同一数值。可测性保证谈论其取值概率有意义。
