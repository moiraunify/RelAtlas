---
relatlas_schema: 2
relatlas_id: llm-math-vector-operations
title: 向量加法与数乘
type: concept
projects:
  - llm_math
connect_to_project: false
demo: false
summary: 定义、形式与推导证明，注明适用条件。
tags:
  - 数学
  - 线性代数
relations:
  - target: llm-math-vectors
    type: part_of
    status: confirmed
    reason: 向量加法与数乘属于向量专题。
  - target: llm-math-linear-combinations
    type: supports
    status: confirmed
    reason: 构造依据：线性组合通过有限次向量加法和数乘构造，张成集合的封闭性由这些运算规律证明。
---

# 向量加法与数乘

## 形式
对 $x,y\in\mathbb R^n$ 与实数 $c$，按坐标定义
$$
x+y=(x_1+y_1,\ldots,x_n+y_n),\qquad cx=(cx_1,\ldots,cx_n).
$$
加法表示位移合成，正数乘保持方向、负数乘反向，绝对值控制伸缩倍数。
## 运算规则与验证
例如数乘对加法分配，因为每个坐标都满足 $c(x_i+y_i)=cx_i+cy_i$，故 $c(x+y)=cx+cy$。类似地，实数加法的交换、结合律逐坐标给出向量相应规律。零向量与负向量分别满足 $x+0=x$、$x+(-x)=0$。
## 边界
坐标逐项相加要求位于同一个坐标空间，或已经约定一致的基与坐标含义。向量之间没有唯一的“乘法”：内积、外积、逐元素乘法和矩阵乘法是不同运算，不能只按符号相似混用。
