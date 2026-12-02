---
relatlas_schema: 2
relatlas_id: llm-math-inner-products-norms
title: 内积与范数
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

# 内积与范数

## 概念
实向量空间的内积是对称、双线性、正定的配对；它赋予长度、夹角与正交的含义。欧氏空间中
$$
\langle x,y\rangle=\sum_i x_i y_i,\qquad \|x\|_2=\sqrt{\langle x,x\rangle}.
$$
范数满足非负且只在零向量取零、绝对齐次性与三角不等式：
$$
\|cx\|=|c|\|x\|,\qquad\|x+y\|\le\|x\|+\|y\|.
$$
## 联系与边界
内积借助柯西–施瓦茨不等式诱导范数；一般范数未必来自内积。有限维空间的不同范数虽具有等价的收敛概念，数值大小与几何形状仍不同。Hölder 和 Minkowski 分别控制乘积和与范数之和，矩阵范数则可衡量线性映射的大小。
