---
relatlas_schema: 2
relatlas_id: llm-math-minkowski
title: Minkowski 不等式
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
    reason: Minkowski 不等式是不等式专题下的具体内容。
---

# Minkowski 不等式

## 条件与形式
对有限实向量 $a,b$ 及 $p\ge1$，定义 $\|a\|_p=(\sum_i|a_i|^p)^{1/p}$，则
$$
\|a+b\|_p\le\|a\|_p+\|b\|_p.
$$
## 证明
$p=1$ 由逐项的 $|a_i+b_i|\le|a_i|+|b_i|$ 相加得到。设 $p>1$，$q=p/(p-1)$，并记 $S=\|a+b\|_p$。若 $S=0$ 则显然成立。否则逐项三角不等式与 Hölder 给出
$$
\begin{aligned}
S^p&\le\sum_i(|a_i|+|b_i|)|a_i+b_i|^{p-1}\\
&\le(\|a\|_p+\|b\|_p)\left(\sum_i|a_i+b_i|^{(p-1)q}\right)^{1/q}\\
&=(\|a\|_p+\|b\|_p)S^{p-1}.
\end{aligned}
$$
除以正数 $S^{p-1}$ 即得结论。$p>1$ 时等号要求两非零向量同向成比例，零向量情形也成立。
