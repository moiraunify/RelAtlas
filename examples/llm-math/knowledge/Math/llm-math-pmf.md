---
relatlas_schema: 2
relatlas_id: llm-math-pmf
title: 概率质量函数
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
    reason: 概率质量函数属于概率专题。
  - target: llm-math-probability-distribution
    type: related_to
    reason: 概率质量函数表示离散分布。
    status: confirmed
  - target: llm-math-expectation
    type: related_to
    reason: 离散可积变量的期望按质量函数加权求和。
    status: confirmed
---

# 概率质量函数

## 定义
离散随机变量的概率质量函数是 $p_X(x)=P(X=x)$，在有限或可数取值集 $S$ 上满足
$$p_X(x)\ge0,\qquad \sum_{x\in S}p_X(x)=1,\qquad P(X\in A)=\sum_{x\in A\cap S}p_X(x).$$
最后一式将事件分成单点事件，并应用可数可加性。Bernoulli 随机变量满足 $p(1)=p$、$p(0)=1-p$。质量函数的数值就是对应点的概率，因此不会超过 $1$；这与概率密度不同。它不适合用来表示连续变量的取值概率。
