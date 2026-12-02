---
relatlas_schema: 2
relatlas_id: llm-math-probability
title: 概率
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
        target: llm-math-statistics,
        type: related_to,
        status: confirmed,
        reason: 基础联系：概率在给定模型下描述随机结果及样本的分布，统计利用观测样本估计模型或总体特征并量化推断的不确定性；概率模型、抽样假设与极限定理为统计推断提供依据。
      }
  ]
---

# 概率

## 概念
概率以样本空间 $\Omega$、事件集合族 $\mathcal F$ 和概率测度 $P$ 描述不确定性。概率非负、总质量为一，并对两两不交事件可列可加：
$$
P(\Omega)=1,\qquad P\!\left(\bigcup_{i=1}^{\infty}A_i\right)=\sum_{i=1}^{\infty}P(A_i).
$$
## 随机变量与条件
随机变量把结果映射为可测的数值，其分布刻画取值规律。对 $P(B)>0$ 的事件，$P(A\mid B)=P(A\cap B)/P(B)$。期望描述加权平均，方差描述围绕期望的平方偏离；使用时要检查有关矩是否存在。
## 边界
独立不等于互斥，概率也不直接表达因果关系。连续分布中单点概率可为零，而区间仍有正概率；概率密度的数值不是单点概率，且密度可能大于一。
