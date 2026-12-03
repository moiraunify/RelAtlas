---
relatlas_schema: 2
relatlas_id: llm-math-vectors
title: 向量
type: concept
projects:
  - llm_math
connect_to_project: true
demo: false
summary: 概念、基本结构与适用边界。
tags:
  - 数学
relations:
  [
    {
        target: llm-math-matrices,
        type: related_to,
        status: confirmed,
        reason: 结构联系：在选定基的坐标表示下，矩阵乘向量表示线性映射作用于向量；Ax 也等于矩阵各列以 x
          的坐标为系数的线性组合。矩阵是线性映射的坐标表示，不能把一般抽象向量一概当成固定坐标列。
      }
  ]
---

# 向量

## 概念
向量是能够进行加法和数乘的数学对象。在选定基后，有限维向量可用有序坐标表示。例如 $x\in\mathbb R^n$ 写为 $x=(x_1,\ldots,x_n)$。
$$
x+y=(x_1+y_1,\ldots,x_n+y_n),\qquad cx=(cx_1,\ldots,cx_n).
$$
## 基本结构
线性组合 $\sum_i c_i v_i$ 描述由已有向量生成新向量。若存在不全为零的系数使组合为零，称这些向量线性相关。向量的坐标依赖基，向量本身与某一种坐标表示需要区分。
## 应用与边界
在机器学习中，向量可表示特征、词元嵌入或模型状态。维数相同并不自动保证两个表示具有可比较的语义；距离和相似度还取决于所选内积、范数及模型约定。
