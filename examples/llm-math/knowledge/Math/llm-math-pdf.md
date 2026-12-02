---
relatlas_schema: 2
relatlas_id: llm-math-pdf
title: 概率密度函数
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
    reason: 概率密度函数属于概率专题。
  - target: llm-math-probability-distribution
    type: related_to
    reason: 概率密度表示绝对连续分布，并非所有分布都有密度。
    status: confirmed
  - target: llm-math-expectation
    type: related_to
    reason: 有密度可积变量的期望通过密度积分计算。
    status: confirmed
  - target: llm-math-integrals
    type: related_to
    reason: 绝对连续分布在区域上的概率由密度积分计算。
    status: confirmed
---

# 概率密度函数

## 定义
当分布对 Lebesgue 测度绝对连续时，可用非负密度 $f_X$ 表示概率：
$$\int_{\mathbb R} f_X(x)\,dx=1,\qquad P(a<X\le b)=\int_a^b f_X(x)\,dx.$$
密度表示单位长度附近的概率集中程度，单个点仍有概率零。均匀分布在 $(0,1/2)$ 上的密度为 $2$，说明密度值可以大于 $1$。分布函数是密度的累积积分；若密度在 $t$ 处连续，则 $F_X'(t)=f_X(t)$。密度只在几乎处处意义下确定，修改有限个点的值不会改变分布。
