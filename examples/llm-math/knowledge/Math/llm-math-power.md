---
relatlas_schema: 2
relatlas_id: llm-math-power
title: 检验功效
type: concept
projects:
  - llm_math
connect_to_project: false
demo: false
summary: 定义、形式与推导证明，注明适用条件。
tags:
  - 数学
  - 统计
relations:
  - target: llm-math-statistics
    type: part_of
    status: confirmed
    reason: 检验功效属于统计专题。
  - target: llm-math-functions
    type: related_to
    reason: 功效是备择参数的函数，其形状依赖检验规则与抽样模型。
    status: confirmed
---

# 检验功效

## 定义与例子
检验在具体备择参数下正确拒绝零假设的概率为
$$\pi(\theta)=P_\theta(X\in R)=1-\beta(\theta).$$
独立正态样本、已知标准差，对 $H_0:\mu=\mu_0$ 作上尾水平 $\alpha$ 检验，有
$$\pi(\mu)=1-\Phi\left(z_{1-\alpha}-\frac{\sqrt n(\mu-\mu_0)}{\sigma}\right).$$
将拒绝条件 $\sqrt n(\bar X-\mu_0)/\sigma>z_{1-\alpha}$ 改写成真实均值下的标准正态事件即得。该模型中固定正向效应与阈值时，增大样本量提高功效。功效必须附带具体备择、检验和抽样假设，不能将单个功效值视为所有情形的表现。
