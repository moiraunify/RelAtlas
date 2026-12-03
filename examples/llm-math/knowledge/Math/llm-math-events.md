---
relatlas_schema: 2
relatlas_id: llm-math-events
title: 事件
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
    reason: 事件属于概率专题。
  - target: llm-math-conditional-probability
    type: supports
    reason: 条件概率在正概率事件上重新归一化。
    status: confirmed
---

# 事件

## 定义
事件是概率空间中属于 $\mathcal F$ 的集合。$A\cap B$ 表示同时发生，$A\cup B$ 表示至少一个发生，$A^c$ 表示不发生。
$$P(A\cup B)=P(A)+P(B)-P(A\cap B).$$
将并集分成 $A\setminus B$、$B\setminus A$、$A\cap B$ 三个不交部分，逐项相加即可证明公式。互斥指 $A\cap B=\varnothing$，与独立的定义不同。连续模型中，单点事件可能概率为零但并非空集，因此概率零不能直接等同于逻辑上不可能。
