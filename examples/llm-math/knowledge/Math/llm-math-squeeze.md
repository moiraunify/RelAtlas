---
relatlas_schema: 2
relatlas_id: llm-math-squeeze
title: 夹逼定理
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
    reason: 夹逼定理是极限专题下的具体内容。
  - target: llm-math-sine-limit
    type: supports
    status: confirmed
    reason: 证明依赖：弧度制下用余弦和常数一夹住正弦与自变量的比值，再由夹逼定理得到零点极限。
---

# 夹逼定理

## 形式
若从某项开始 $a_n\le b_n\le c_n$，且 $a_n\to L$、$c_n\to L$，则 $b_n\to L$。函数在去心邻域中的版本同理。
## 证明
给定 $\varepsilon>0$，由两侧收敛，存在共同阈值 $N$，使 $n\ge N$ 时
$$
L-\varepsilon<a_n\le b_n\le c_n<L+\varepsilon.
$$
故 $|b_n-L|<\varepsilon$，按定义得到结论。两侧必须趋向同一个数。
## 示例
当 $x\ne0$，
$$
-x^2\le x^2\sin(1/x)\le x^2.
$$
两侧在 $x\to0$ 时都趋零，所以中间表达式也趋零，即使 $\sin(1/x)$ 本身在零点附近持续振荡。
