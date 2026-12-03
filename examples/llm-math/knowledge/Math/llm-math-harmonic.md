---
relatlas_schema: 2
relatlas_id: llm-math-harmonic
title: 调和级数
type: concept
projects:
  - llm_math
connect_to_project: false
demo: false
summary: 形式、适用条件及推导证明。
tags:
  - 数学
relations:
  - target: llm-math-series
    type: part_of
    status: confirmed
    reason: 调和级数是级数专题下的具体内容。
  - target: llm-math-p-series
    type: related_to
    status: confirmed
    reason: 特殊情形：调和级数就是 p 级数在指数 p 等于一时的情形，体现收敛判别的临界边界。
  - target: llm-math-alternating-harmonic
    type: related_to
    status: confirmed
    reason: 绝对收敛对照：交错调和级数的绝对值级数是调和级数；前者收敛、后者发散，因此前者条件收敛。
---

# 调和级数

## 形式与结论
$$
\sum_{n=1}^{\infty}\frac1n=1+\frac12+\frac13+\cdots
$$
通项趋于零，但部分和趋向正无穷，故发散。
## 分组证明
第 $k$ 组取 $n=2^{k-1}+1,\ldots,2^k$，共有 $2^{k-1}$ 项，每项至少为 $2^{-k}$，所以
$$
\sum_{n=2^{k-1}+1}^{2^k}\frac1n\ge\frac12,\qquad S_{2^m}\ge1+\frac m2\longrightarrow+\infty.
$$
由于部分和递增，这个子序列无界意味着全部部分和趋向正无穷。
## 启示
通项趋零是收敛的必要条件，不能作为充分条件。这里按有限部分和分组，没有对未定义的无穷和作运算。
