---
relatlas_schema: 2
relatlas_id: llm-math-supporting-line
title: 支撑线不等式
type: concept
projects:
  - llm_math
connect_to_project: false
demo: false
summary: 定义、适用条件与推导证明。
tags:
  - 数学
relations:
  - target: llm-math-convexity
    type: part_of
    status: confirmed
    reason: 支撑线不等式属于凸性专题。
  - target: llm-math-inequalities
    type: part_of
    status: confirmed
    reason: 支撑线不等式也是不等式专题中的内容，给出可微凸函数的一阶全局下界。
  - target: llm-math-jensen
    type: supports
    status: confirmed
    reason: 有条件的另一种证明：当凸函数在包含所用点的开区间上可微时，在加权平均点使用支撑线不等式，逐项加权求和后导数项抵消，即得 Jensen。不作为一般
      Jensen 的必要前提；一般 Jensen 不要求可微。
---

# 支撑线不等式

## 条件与形式
设 $f$ 在开区间上可微且凸。任意 $x,y$ 满足
$$
f(y)\ge f(x)+f'(x)(y-x).
$$
即任一点的切线都是函数的全局下界。
## 证明
由凸性，对 $0<t<1$，有 $f(x+t(y-x))\le(1-t)f(x)+tf(y)$。移项并除以 $t$，再令 $t\downarrow0$，左侧趋于 $f'(x)(y-x)$，即得结论。
## 逆向与应用
若该支撑线式对任意两点成立，令 $z=(1-t)x+ty$，分别以 $z$ 为基点比较 $x,y$，加权相加后导数项抵消，就得到凸性定义。因此对可微函数它也是等价刻画。
若某点 $f'(x)=0$，则 $f(y)\ge f(x)$ 对所有 $y$ 成立，故该点是全局最小点。
