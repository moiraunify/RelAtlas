---
relatlas_schema: 2
relatlas_id: llm-math-exponential-functions
title: 指数函数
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
    reason: 指数函数是函数专题中的类别节点；类别可能存在包含、重叠或条件区别。
  - target: llm-math-logarithmic-functions
    type: related_to
    status: confirmed
    reason: 互逆关系：底数为正且不等于一时，同底指数与对数在相应定义域和值域之间互逆。
  - target: llm-math-exponential-series
    type: related_to
    status: confirmed
    reason: 表示关系：自然指数函数有全实轴收敛的幂级数表示；已有级数笔记用 Taylor 余项证明该表示。
  - target: llm-math-strict-convexity
    type: related_to
    status: confirmed
    reason: 性质联系：正底且不等于一的指数函数二阶导数处处为正，所以严格凸，但仍不保证在整个实轴取得最小值。
  - target: llm-math-transcendental-functions
    type: related_to
    status: confirmed
    reason: 类别关系：非退化指数函数是超越函数；底数为一时退化的常函数不属于此结论。
---

# 指数函数

## 形式
通常指数函数指
$$
f(x)=a^x=\exp(x\ln a),\qquad a>0,\quad a\ne1,\quad x\in\mathbb R.
$$
其值始终为正，底数为一时退化为常函数。自然指数函数是 $a=e$ 的情形。
## 性质与依据
在已知自然指数求导公式的基础上，链式法则给出
$$
(a^x)'=(\ln a)a^x,\qquad(a^x)''=(\ln a)^2a^x>0.
$$
因此 $a>1$ 时严格递增，$0<a<1$ 时严格递减；两种情形都严格凸。其逆函数是同底对数，必须相应交换定义域与值域。
## 与级数的联系
自然指数有展开 $e^x=\sum_{n=0}^{\infty}x^n/n!$，对所有实数成立；现有指数幂级数笔记用 Taylor 余项证明这一表示。非退化指数函数属于超越函数，不是某个有限次数的多项式。[定义与表示](https://dlmf.nist.gov/4.2)
指数与幂函数还需区分：前者的变量在指数上，后者的变量在底数上。
