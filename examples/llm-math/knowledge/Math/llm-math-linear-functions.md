---
relatlas_schema: 2
relatlas_id: llm-math-linear-functions
title: 线性函数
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
    reason: 线性函数是函数专题中的类别节点；类别可能存在包含、重叠或条件区别。
  - target: llm-math-polynomial-functions
    type: related_to
    status: confirmed
    reason: 特殊形式：一元仿射表达式 ax+b 是多项式；在线性代数的严格约定中，仅偏置为零时是线性映射。
  - target: llm-math-vector-spaces
    type: related_to
    status: confirmed
    reason: 结构联系：严格线性映射保持加法与数乘，仿射函数则可能不保持零向量；两种术语应区分。
  - target: llm-math-matrices
    type: related_to
    status: confirmed
    reason: 坐标表示：高维严格线性映射由矩阵乘法 Ax 表示，加入偏置成为仿射映射 Ax+b。
---

# 线性函数

## 形式与术语
一元函数中，常见的直线形式为
$$
f(x)=ax+b,\qquad x\in\mathbb R.
$$
初等微积分教材有时称它为线性函数；在线性代数的严格约定中，它是仿射函数，只有 $b=0$ 时才是线性映射。$a\ne0$ 时也称一次函数，$a=0$ 则是常函数。[教材中的用法](https://openstax.org/books/calculus-volume-1/pages/1-2-basic-classes-of-functions)
## 性质与推导
任意 $h\ne0$ 的差商恒为 $a$，故 $f'=a$。它在实轴连续；$a>0$ 时严格递增，$a<0$ 时严格递减。对任意 $t\in[0,1]$，
$$
f((1-t)x+ty)=(1-t)f(x)+tf(y),
$$
因此仿射函数同时凸且凹。
## 结构与应用
严格线性要求保持加法与数乘，特别是 $f(0)=0$。高维版本是 $x\mapsto Ax$；加入偏置得到仿射映射 $Ax+b$。这一区别连接矩阵、线性空间与神经网络中的线性层。
