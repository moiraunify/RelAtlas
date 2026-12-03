---
relatlas_schema: 2
relatlas_id: llm-math-bayes
title: Bayes 公式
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
    reason: Bayes 公式属于概率专题。
---

# Bayes 公式

## 形式与推导
设 $A_i$ 为概率为正的有限划分，且 $P(B)>0$，则
$$P(A_j\mid B)=\frac{P(B\mid A_j)P(A_j)}{\sum_i P(B\mid A_i)P(A_i)}.$$
分子由乘法公式得到 $P(A_j\cap B)$，分母用全概率公式展开 $P(B)$。先验概率 $P(A_j)$ 在观察到 $B$ 后更新为后验概率，似然项 $P(B\mid A_j)$ 衡量各情形对观测的相容程度。例如两个等概率盒子产生红球的概率分别为 $0.8,0.2$，观察红球后来自第一个盒子的概率为 $0.8$。似然本身不是后验概率，不能忽略先验和归一化。
