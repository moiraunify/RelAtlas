---
relatlas_schema: 2
relatlas_id: llm-math-independence
title: 独立性
type: concept
projects:
  - llm_math
connect_to_project: false
demo: false
summary: 定义、形式与推导证明，注明适用条件。
tags:
  - 数学
  - 概率
relations:
  - target: llm-math-probability
    type: part_of
    status: confirmed
    reason: 独立性属于概率专题。
  - target: llm-math-joint-distribution
    type: related_to
    reason: 独立性对应联合分布的乘积分解。
    status: confirmed
  - target: llm-math-covariance
    type: related_to
    reason: 有限二阶矩下独立蕴含协方差为零，逆命题一般不成立。
    status: confirmed
  - target: llm-math-law-large-numbers
    type: supports
    reason: 本节点弱大数定律的独立同分布版本需要样本相互独立。
    status: confirmed
  - target: llm-math-central-limit
    type: supports
    reason: 本节点中心极限定理采用独立同分布样本条件。
    status: confirmed
  - target: llm-math-maximum-likelihood
    type: supports
    reason: 独立抽样时联合似然分解为各观测项乘积。
    status: confirmed
---

# 独立性

## 定义
事件独立指 $P(A\cap B)=P(A)P(B)$。随机变量 $X,Y$ 独立，指对任意 Borel 集 $A,B$，
$$P(X\in A,Y\in B)=P(X\in A)P(Y\in B).$$
存在联合密度时，这等价于联合密度几乎处处等于边缘密度乘积；离散情形同理。若 $P(B)>0$，独立事件满足 $P(A\mid B)=P(A)$。互斥的两个正概率事件不独立。三个及以上变量的两两独立弱于相互独立；使用独立同分布定理时需要检查整组样本的相互独立性。
