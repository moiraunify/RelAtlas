---
relatlas_schema: 2
relatlas_id: llm-math-sine-limit
title: 重要极限：$\frac{\sin x}{x}$
type: concept
projects:
  - llm_math
connect_to_project: false
demo: false
summary: 形式、适用条件及推导证明。
tags:
  - 数学
relations:
  - target: llm-math-limits
    type: part_of
    status: confirmed
    reason: 重要极限：sin x / x是极限专题下的具体内容。
---

# 重要极限：$\frac{\sin x}{x}$

## 形式
以弧度计量角度时，
$$
\lim_{x\to0}\frac{\sin x}{x}=1.
$$
## 几何夹逼证明
对 $0<x<\pi/2$，比较单位圆内接三角形、扇形与外切三角形的面积，可得
$$
\tfrac12\sin x<\tfrac12x<\tfrac12\tan x.
$$
因 $\sin x>0$ 且 $\cos x>0$，整理得到
$$
\cos x<\frac{\sin x}{x}<1.
$$
由 $0\le1-\cos x=2\sin^2(x/2)\le x^2/2$，左侧趋 $1$，夹逼得到右极限为 $1$。比值是偶函数，因此左极限也为 $1$。
## 前提
扇形面积公式中的 $x$ 必须是弧度。本证明使用几何估计，避免用依赖此极限证明的正弦导数来反证自身。
