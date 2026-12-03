---
relatlas_schema: 2
relatlas_id: llm-math-rational-functions
title: 有理函数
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
    reason: 有理函数是函数专题中的类别节点；类别可能存在包含、重叠或条件区别。
  - target: llm-math-algebraic-functions
    type: related_to
    status: confirmed
    reason: 类别关系：有理表达式 y=P(x)/Q(x) 满足多项式方程 Q(x)y-P(x)=0，须排除原分母零点。
  - target: llm-math-function-limit
    type: related_to
    status: confirmed
    reason: 极限应用：约去公因子可能揭示可去间断点处的极限，但不能自动补上原函数未定义的点。
  - target: llm-math-continuity
    type: related_to
    status: confirmed
    reason: 性质联系：有理函数在分母非零的定义域内连续；分母零点需分别检查，不能全部视作可去间断点。
  - target: llm-math-derivative-rules
    type: related_to
    status: confirmed
    reason: 求导依据：在分母非零处，用商法则得到有理函数的导数公式。
---

# 有理函数

## 形式
有理函数写为
$$
f(x)=\frac{P(x)}{Q(x)},\qquad P,Q\in\mathbb R[x],\quad Q\not\equiv0.
$$
对一个具体表达式，实定义域排除分母为零的点。多项式对应 $Q=1$ 的特殊情形。
## 性质与推导
在分母非零处，函数连续且可导；由商法则，
$$
f'(x)=\frac{P'(x)Q(x)-P(x)Q'(x)}{Q(x)^2}.
$$
关系 $Q(x)y-P(x)=0$ 是多项式关系，因此有理函数属于代数函数。
## 定义域与极限
例如 $(x^2-1)/(x-1)=x+1$ 只在 $x\ne1$ 时成立。原表达式在一点无定义，但该点极限存在且等于二；把该点补成二是连续延拓，不能把化简等号当作原定义域自动扩大。分母零点也可能产生真正的极点，须分别检查。
