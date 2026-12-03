---
relatlas_schema: 2
relatlas_id: llm-math-improper-integral
title: 广义积分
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
    reason: 广义积分属于积分专题。
---

# 广义积分

## 定义
若每个有限区间上可积，则定义
$$
\int_a^\infty f(x)\,dx=\lim_{R\to\infty}\int_a^R f(x)\,dx,
$$
只有右侧为有限实数时才称收敛。端点奇点也以单侧极限定义；多个异常端点必须分别收敛，不能任意相消。
## 幂函数判别的证明
对 $p\ne1$，有限端点计算得到
$$
\int_1^R x^{-p}\,dx=\frac{R^{1-p}-1}{1-p}.
$$
若 $p>1$，$R^{1-p}\to0$，积分收敛到 $1/(p-1)$；若 $p<1$，表达式趋正无穷。$p=1$ 时积分为 $\log R\to\infty$。因此在无穷远端收敛当且仅当 $p>1$。
类似计算 $\int_\varepsilon^1x^{-p}dx$ 并令 $\varepsilon\downarrow0$，可得零点奇性收敛当且仅当 $p<1$。同一表达式在不同端点有不同判别条件。
