---
relatlas_schema: 2
relatlas_id: llm-math-vector-spaces
title: 线性空间
type: concept
projects:
  - llm_math
connect_to_project: true
demo: false
summary: 概念、基本结构与适用边界。
tags:
  - 数学
relations: []
---

# 线性空间

## 概念
实线性空间是带有加法与实数数乘的集合，运算满足结合、交换、分配等公理，并具有零向量与加法逆元。它把向量运算从坐标数列推广到函数、多项式等对象。
$$
\operatorname{span}(v_1,\ldots,v_k)=\left\{\sum_{i=1}^k c_i v_i:c_i\in\mathbb R\right\}.
$$
## 基、维数与映射
线性无关且张成整个空间的向量组称为基；有限维空间中基的元素数为维数。线性映射满足 $T(ax+by)=aT(x)+bT(y)$；零空间描述映到零的向量，像空间描述所有可达到的输出。
## 适用边界
子空间必须对加法、数乘封闭并包含零向量。平面上不经过原点的直线是仿射集合，一般不是子空间。抽象线性空间不自动带有长度、夹角或距离，这些需要额外结构。
