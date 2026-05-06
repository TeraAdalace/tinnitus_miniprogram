# 沙箱支付说明

## 当前流程

1. 用户在个人中心或治疗列表点击开通入口。
2. 确认后进入 `pages/payment/treatment/index` 沙箱支付页。
3. 页面调用云函数 `createTreatmentPayment` 创建沙箱订单，订单写入 `treatment_pay_orders`。
4. 用户点击“沙箱确认支付”后，页面调用 `queryTreatmentPayment` 并传入 `sandboxConfirm: true`。
5. 云函数将订单标记为 `PAID`，并回写用户字段：
   - `isPaid: true`
   - `paidTime`
   - `lastPayOrderNo`
   - `lastPayTransactionId`
   - `lastPayMode: 'sandbox'`

## 需要部署的云函数

请在微信开发者工具中上传并部署：

- `createTreatmentPayment`
- `queryTreatmentPayment`

当前为沙箱支付，不会拉起真实微信支付，也不会真实扣款。
