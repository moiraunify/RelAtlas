---
relatlas_schema: 2
relatlas_id: llm-math-conditional-probability
title: 条件概率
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
    reason: 条件概率属于概率专题。
  - target: llm-math-total-probability
    type: supports
    reason: 条件概率乘法公式与事件划分推出全概率公式。
    status: confirmed
  - target: llm-math-bayes
    type: supports
    reason: Bayes 公式由两个方向的条件概率乘法公式推出。
    status: confirmed
---

# 条件概率

## 定义与乘法公式
当 $P(B)>0$ 时，在已知 $B$ 发生的条件下，
$$P(A\mid B)=\frac{P(A\cap B)}{P(B)},\qquad P(A\cap B)=P(A\mid B)P(B).$$
这相当于把参考范围限制到 $B$，再将其中概率归一化。公平骰子已知点数为偶数时，点数为六的条件概率为 $(1/6)/(1/2)=1/3$。条件概率不是交换对称的，通常 $P(A\mid B)\ne P(B\mid A)$。当条件事件概率为零时不能直接使用此比值；连续随机变量的条件分布需要另外定义。
