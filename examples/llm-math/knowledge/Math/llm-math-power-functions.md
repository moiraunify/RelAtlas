---
relatlas_schema: 2
relatlas_id: llm-math-power-functions
title: 幂函数
type: concept
projects:
  - llm_math
connect_to_project: false
demo: false
summary: 定义、定义域、性质与推导，注明分类条件及关联。
tags:
  - 数学
  - 函数
relations:
  - target: llm-math-functions
    type: part_of
    status: confirmed
    reason: 幂函数是函数专题中的类别节点；类别可能存在包含、重叠或条件区别。
  - target: llm-math-polynomial-functions
    type: related_to
    status: confirmed
    reason: 有条件的特殊情形：非负整数幂可给出多项式；一般实指数幂不能自动归为多项式。
  - target: llm-math-algebraic-functions
    type: related_to
    status: confirmed
    reason: 有条件的类别关系：实有理指数幂在合法区间及选定分支上满足多项式方程，因此是代数函数。
  - target: llm-math-transcendental-functions
    type: related_to
    status: confirmed
    reason: 有条件的类别关系：无理实指数的幂函数在正半轴不满足多项式关系，属于超越函数；不同指数的分类不同。
  - target: llm-math-p-series
    type: related_to
    status: confirmed
    reason: 离散应用：p 级数由正整数处的衰减幂函数取值构成；求和收敛须单独判别。
  - target: llm-math-improper-integral
    type: related_to
    status: confirmed
    reason: 连续应用：衰减幂的广义积分在无穷远与零点附近具有不同的收敛条件。
  - target: llm-math-convexity
    type: related_to
    status: confirmed
    reason: 曲率联系：正半轴上实幂函数的二阶导数由指数乘指数减一决定符号，凸凹性依赖指数。
---

# 幂函数

## 形式与定义域
实幂函数写为 $f(x)=x^\alpha$。对任意实指数，一个统一定义是
$$
x^\alpha=\exp(\alpha\ln x),\qquad x>0.
$$
负数与零能否纳入定义域取决于指数；负指数不能直接在零点取值，分数指数还涉及实根的存在与分支。
## 微积分性质
在正半轴上，由指数、对数的求导公式及链式法则，
$$
f'(x)=\alpha x^{\alpha-1},\qquad f''(x)=\alpha(\alpha-1)x^{\alpha-2}.
$$
所以 $\alpha\le0$ 或 $\alpha\ge1$ 时凸，$0<\alpha<1$ 时严格凹。
## 分类与应用
非负整数幂可得到多项式。若 $\alpha=m/n$，其中 $m$ 为整数、$n$ 为正整数，在正半轴消去分母即可得到多项式关系，故为代数函数；若指数无理，则在正半轴属于超越函数。这些分类有条件，不能把所有幂函数都归入同一类。
衰减幂 $x^{-p}$ 同时出现在 p 级数和广义积分中，但离散求和与连续积分的收敛仍须分别论证。
