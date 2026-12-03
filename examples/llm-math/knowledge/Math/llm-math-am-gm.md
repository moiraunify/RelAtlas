---
relatlas_schema: 2
relatlas_id: llm-math-am-gm
title: AM–GM 不等式
type: concept
projects:
  - llm_math
connect_to_project: false
demo: false
summary: 形式、适用条件及推导证明。
tags:
  - 数学
relations:
  - target: llm-math-inequalities
    type: part_of
    status: confirmed
    reason: AM–GM 不等式是不等式专题下的具体内容。
---

# AM–GM 不等式

## 条件与形式
对非负实数 $x_1,\ldots,x_n$，
$$
\frac{x_1+\cdots+x_n}{n}\ge(x_1\cdots x_n)^{1/n}.
$$
## 证明
先设各项严格为正。自然对数满足 $(\log t)''=-1/t^2<0$，所以严格凹。由有限加权 Jensen 不等式的凹函数版本，
$$
\log\!\left(\frac1n\sum_i x_i\right)\ge\frac1n\sum_i\log x_i=\log\!\left((\prod_i x_i)^{1/n}\right).
$$
指数函数递增，取指数得结论。若有零项，右侧为零、左侧非负，结论仍成立。
## 等号
正数情形由严格凹性得所有 $x_i$ 相等；含零项时等号要求全部为零。因此统一的等号条件是全部变量相等。
