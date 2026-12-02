---
relatlas_schema: 2
relatlas_id: llm-math-extreme-value
title: 最值定理
type: concept
projects:
  - llm_math
connect_to_project: false
demo: false
summary: 定义、适用条件与推导证明。
tags:
  - 数学
relations:
  - target: llm-math-continuity
    type: part_of
    status: confirmed
    reason: 最值定理属于连续性专题。
  - target: llm-math-rolle
    type: supports
    status: confirmed
    reason: 证明依赖：Rolle 定理的现有证明利用闭区间最值定理找到内部极值，再由可导性推出导数为零。
---

# 最值定理

## 条件与结论
连续函数 $f:[a,b]\to\mathbb R$ 在闭有界区间上取得最大值与最小值。
## 证明
先证有界。若不有界，可取 $x_n\in[a,b]$ 使 $|f(x_n)|>n$。由有界数列的收敛子列定理，某子列 $x_{n_k}\to c\in[a,b]$；连续性给出 $f(x_{n_k})\to f(c)$，与绝对值无界矛盾。
令 $M=\sup f([a,b])$。由上确界性质，可取 $y_n$ 满足
$$
M-1/n<f(y_n)\le M.
$$
再取 $y_{n_k}\to d\in[a,b]$，连续性与夹逼给出 $f(d)=M$。对 $-f$ 应用同样论证得到最小值。
## 边界
$f(x)=x$ 在 $(0,1)$ 连续，却不取得最大最小值。闭性与有界性在这个定理中都很重要。
