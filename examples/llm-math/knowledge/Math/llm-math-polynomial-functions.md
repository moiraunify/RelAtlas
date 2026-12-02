---
relatlas_schema: 2
relatlas_id: llm-math-polynomial-functions
title: 多项式函数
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
    reason: 多项式函数是函数专题中的类别节点；类别可能存在包含、重叠或条件区别。
  - target: llm-math-rational-functions
    type: related_to
    status: confirmed
    reason: 特殊情形：多项式可写作分母恒为一的有理函数。
  - target: llm-math-taylor
    type: related_to
    status: confirmed
    reason: 精确展开：多项式达到其次数的 Taylor 展开就是原函数，更高阶余项为零。
  - target: llm-math-derivative-rules
    type: related_to
    status: confirmed
    reason: 求导依据：整数幂的导数与有限和、常数倍法则给出多项式的求导公式。
  - target: llm-math-continuity
    type: related_to
    status: confirmed
    reason: 性质联系：实多项式在整个实轴连续，并且可以任意阶求导。
---

# 多项式函数

## 形式
实多项式函数为有限和
$$
P(x)=\sum_{k=0}^n a_kx^k,\qquad a_k\in\mathbb R.
$$
非零多项式的次数由最高非零系数决定；零多项式的次数须另作约定。定义域可取整个实轴。
## 推导与性质
由整数幂的导数及有限和求导法则，
$$
P'(x)=\sum_{k=1}^n ka_kx^{k-1}.
$$
反复求导后最终为零，因此在任意中心的有限 Taylor 展开达到次数后就精确等于原多项式，没有更高阶余项。多项式在实轴连续且可任意阶求导。
## 类别关系
直线形式 $ax+b$ 是特殊多项式；多项式也可写成分母为一的有理函数。一般幂级数并非多项式，关键区别是有限和与无穷和；只有在满足收敛及余项条件时，才可用级数表示其他函数。
