---
relatlas_schema: 2
relatlas_id: llm-math-information-theory
title: 信息论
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

# 信息论

## 概念
信息论用概率分布量化不确定性、编码代价和分布差异。对有限离散分布 $p$，熵定义为
$$
H(p)=-\sum_i p_i\log p_i,\qquad0\log0:=0.
$$
取自然对数时单位为 nat，取以二为底的对数时单位为 bit。
## 分布之间的量
交叉熵 $H(p,q)=-\sum_i p_i\log q_i$ 描述用 $q$ 对来自 $p$ 的样本编码时的平均代价。若 $p_i>0$ 处都有 $q_i>0$，则
$$
D_{\mathrm{KL}}(p\|q)=\sum_i p_i\log\frac{p_i}{q_i}=H(p,q)-H(p).
$$
## 边界与应用
求和中 $p_i=0$ 的项按零处理。若某处 $p_i>0$ 而 $q_i=0$，相应 KL 为正无穷。KL 通常不对称，也不是距离度量。语言模型的负对数似然与交叉熵相关；条件熵和互信息进一步描述条件不确定性与变量依赖。
