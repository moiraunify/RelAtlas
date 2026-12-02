---
relatlas_schema: 2
relatlas_id: llm-math-optimization
title: 优化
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

# 优化

## 概念
优化研究在可行集合内寻找目标函数较小或较大的取值。常见形式为
$$
\min_{x\in C}f(x),
$$
其中 $C$ 表示约束允许的点。最优值与取得该值的最优点不同，最优点可能不存在、可能不唯一。
## 局部信息与全局结构
内点的可微局部极小点必须满足梯度为零，但驻点也可能是极大点或鞍点。在可微凸问题中，零梯度可推出全局最小；严格凸性保证最小点至多一个，不保证存在。
## 算法与边界
梯度下降使用 $x_{k+1}=x_k-\eta_k\nabla f(x_k)$ 迭代。步长、光滑性、凸性与约束处理决定收敛性质，不能只凭迭代公式保证成功。约束问题还需考察边界和约束资格条件；Lagrange 乘子及 KKT 条件都有适用前提。
