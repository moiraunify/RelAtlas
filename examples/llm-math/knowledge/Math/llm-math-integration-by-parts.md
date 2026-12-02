---
relatlas_schema: 2
relatlas_id: llm-math-integration-by-parts
title: 分部积分法
type: concept
projects:
  - llm_math
connect_to_project: false
demo: false
summary: 定义、适用条件与推导证明。
tags:
  - 数学
relations:
  - target: llm-math-integrals
    type: part_of
    status: confirmed
    reason: 分部积分法属于积分专题。
---

# 分部积分法

## 条件与公式
若 $u,v\in C^1([a,b])$，则
$$
\int_a^b u(x)v'(x)\,dx=[u(x)v(x)]_a^b-\int_a^b u'(x)v(x)\,dx.
$$
## 推导证明
由乘积求导法则，$(uv)'=u'v+uv'$。在 $[a,b]$ 上积分并用微积分基本定理，得到端点乘积差等于两项积分之和，移项即得公式。
## 示例
取 $u=x$、$v'=e^x$，则 $u'=1$、$v=e^x$，所以
$$
\int_0^1xe^x\,dx=[xe^x]_0^1-\int_0^1e^x\,dx=e-(e-1)=1.
$$
选择因子时，通常让求导后更简单的部分作 $u$；这是一种策略而非普遍定理。无穷端点情形须先在有限区间使用公式，再逐项检验极限。
