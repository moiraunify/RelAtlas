---
relatlas_schema: 2
relatlas_id: llm-math-sequence-limit
title: 数列极限
type: concept
projects:
  - llm_math
connect_to_project: false
demo: false
summary: 形式、适用条件及推导证明。
tags:
  - 数学
relations:
  - target: llm-math-limits
    type: part_of
    status: confirmed
    reason: 数列极限是极限专题下的具体内容。
  - target: llm-math-series
    type: supports
    status: confirmed
    reason: 定义依赖：无穷级数的和由其有限部分和构成的数列之极限定义；收敛要求这个极限为有限实数。
---

# 数列极限

## 定义
$$
\lim_{n\to\infty}a_n=L\iff\forall\varepsilon>0\ \exists N\in\mathbb N\ \forall n\ge N:\ |a_n-L|<\varepsilon.
$$
$N$ 可依赖 $\varepsilon$，但不能随之后的 $n$ 改变。
## 示例证明
证明 $1/n\to0$：给定 $\varepsilon>0$，选整数 $N>1/\varepsilon$，则所有 $n\ge N$ 有 $|1/n|\le1/N<\varepsilon$。
## 唯一性证明
若同时有极限 $A\ne B$，取 $\varepsilon=|A-B|/3$。当 $n$ 同时超过两定义中的阈值时，
$$
|A-B|\le|A-a_n|+|a_n-B|<2|A-B|/3,
$$
矛盾，故极限唯一。有限项修改不影响结论，因为阈值可以选在修改位置之后。
