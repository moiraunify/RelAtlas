---
relatlas_schema: 2
relatlas_id: llm-math-cauchy-schwarz
title: 柯西–施瓦茨不等式
type: concept
projects:
  - llm_math
connect_to_project: false
demo: false
summary: 形式、适用条件及推导证明。
tags:
  - 数学
relations:
  - target: llm-math-inequalities
    type: part_of
    status: confirmed
    reason: 柯西–施瓦茨不等式是不等式专题下的具体内容。
  - target: llm-math-holder
    type: related_to
    status: confirmed
    reason: 特殊情形：Hölder 在两个共轭指数都等于二时给出柯西不等式的绝对值乘积和形式；它与实向量的柯西–施瓦茨不等式可相互推出。
---

# 柯西–施瓦茨不等式

## 形式
对任意实数 $a_i,b_i$，
$$
\left(\sum_{i=1}^na_ib_i\right)^2\le\left(\sum_{i=1}^na_i^2\right)\left(\sum_{i=1}^nb_i^2\right).
$$
## 平方和证明
展开两侧之差并合并交叉项，得到 Lagrange 恒等式：
$$
\left(\sum_i a_i^2\right)\left(\sum_i b_i^2\right)-\left(\sum_i a_ib_i\right)^2=\sum_{i<j}(a_ib_j-a_jb_i)^2\ge0.
$$
每个平方均非负，因此命题成立。
## 等号
等号当且仅当两向量线性相关，包括其中一个是零向量的情形。它在欧氏空间中表达内积绝对值不超过长度之积，常用来控制乘积和。
