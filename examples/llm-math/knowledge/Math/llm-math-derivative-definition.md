---
relatlas_schema: 2
relatlas_id: llm-math-derivative-definition
title: 导数定义与局部线性近似
type: concept
projects:
  - llm_math
connect_to_project: false
demo: false
summary: 定义、适用条件与推导证明。
tags:
  - 数学
relations:
  - target: llm-math-derivatives
    type: part_of
    status: confirmed
    reason: 导数定义与局部线性近似属于导数专题。
---

# 导数定义与局部线性近似

## 形式
函数在内点 $a$ 可导，等价于存在实数 $L$，使
$$
f(a+h)=f(a)+Lh+r(h),\qquad \frac{r(h)}h\to0.
$$
此时 $L=f'(a)$。
## 等价性证明
若差商趋于 $L$，定义 $r(h)=f(a+h)-f(a)-Lh$，则 $r(h)/h$ 是差商减 $L$，趋零。反过来，将展开式除以 $h\ne0$，差商为 $L+r(h)/h\to L$。
由此增量 $Lh+r(h)\to0$，所以可导必连续。
## 示例与反例
$(a+h)^2-a^2=2ah+h^2$，余项 $h^2=o(h)$，故 $(x^2)'|_{x=a}=2a$。而 $|h|/h$ 左右极限分别为 $-1$ 与 $1$，因此 $|x|$ 在零点不可导。
