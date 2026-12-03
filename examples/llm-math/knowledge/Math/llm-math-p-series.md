---
relatlas_schema: 2
relatlas_id: llm-math-p-series
title: p 级数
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
    reason: p 级数是级数专题下的具体内容。
---

# p 级数

## 形式与判别
$$
\sum_{n=1}^{\infty}\frac1{n^p}\quad(p\in\mathbb R),\qquad \text{收敛当且仅当 }p>1.
$$
## 证明
若 $p\le0$，通项不趋零。对 $p>0$，把正项分成 $2^k\le n<2^{k+1}$ 的有限块，则
$$
2^{-p}2^{k(1-p)}\le\sum_{n=2^k}^{2^{k+1}-1}n^{-p}\le2^{k(1-p)}.
$$
若 $p>1$，右侧关于 $k$ 构成公比 $2^{1-p}<1$ 的几何级数，故全部部分和有上界，原级数收敛。
若 $0<p\le1$，每块至少为 $2^{-p}$，块数增加使部分和无界，故发散。
## 临界情形
$p=1$ 正是调和级数。改变指数跨过 $1$ 会改变收敛性，不能仅凭通项下降就判断收敛。
