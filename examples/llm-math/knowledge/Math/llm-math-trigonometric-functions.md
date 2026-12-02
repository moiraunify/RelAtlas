---
relatlas_schema: 2
relatlas_id: llm-math-trigonometric-functions
title: 三角函数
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
    reason: 三角函数是函数专题中的类别节点；类别可能存在包含、重叠或条件区别。
  - target: llm-math-sine-limit
    type: related_to
    status: confirmed
    reason: 证明联系：弧度制下的正弦重要极限与三角加法公式共同用于推导正弦函数的导数。
  - target: llm-math-taylor
    type: related_to
    status: confirmed
    reason: 近似联系：正弦、余弦可使用 Taylor 定理进行局部近似；进一步成为无穷展开时仍须证明余项趋零。
  - target: llm-math-transcendental-functions
    type: related_to
    status: confirmed
    reason: 类别关系：正弦、余弦、正切等非恒常三角函数是经典超越函数，使用时保留各自定义域限制。
---

# 三角函数

## 形式与定义域
单位圆以弧度参数定义正弦、余弦；常见派生函数有 $\tan x=\sin x/\cos x$，要求 $\cos x\ne0$。正弦、余弦在实轴上连续，周期均为 $2\pi$，并满足
$$
\sin^2x+\cos^2x=1.
$$
[三角函数定义与周期](https://dlmf.nist.gov/4.14)
## 求导推导
利用加法公式，
$$
\frac{\sin(x+h)-\sin x}{h}=\sin x\frac{\cos h-1}{h}+\cos x\frac{\sin h}{h}.
$$
由现有正弦重要极限及 $|1-\cos h|\le h^2/2$，两项分别趋于零和 $\cos x$，故 $(\sin x)'=\cos x$。类似可得 $(\cos x)'=-\sin x$，再用商法则得到正切的导数。
## 联系与边界
Taylor 定理可进一步用于局部近似及幂级数展开；正弦、余弦等非退化三角函数是经典超越函数。上述导数和重要极限均使用弧度制，不能直接把度数代入同一公式。
