---
relatlas_schema: 2
relatlas_id: llm-math-total-probability
title: 全概率公式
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
    reason: 全概率公式属于概率专题。
  - target: llm-math-bayes
    type: supports
    reason: 全概率公式给出 Bayes 公式的归一化分母。
    status: confirmed
---

# 全概率公式

## 形式与证明
若 $A_1,\ldots,A_k$ 构成样本空间的有限划分，且各 $P(A_i)>0$，则任意事件 $B$ 满足
$$P(B)=\sum_{i=1}^k P(B\mid A_i)P(A_i).$$
因为 $B$ 是互不相交的 $B\cap A_i$ 的并，先用可加性，再对各项使用条件概率乘法公式即可。公式把总体概率分解成各情形下概率的加权平均，权重是情形本身出现的概率。可数划分也有相应版本；各情形必须互不相交并覆盖全部可能，否则会重复计数或遗漏。
