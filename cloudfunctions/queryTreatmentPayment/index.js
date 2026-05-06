// 云函数入口文件
const cloud = require('wx-server-sdk')

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
})

const db = cloud.database()
const usersCollection = db.collection('users')
const ordersCollection = db.collection('treatment_pay_orders')

async function getUserByOpenid(openid) {
  const userRes = await usersCollection.where({
    _openid: openid
  }).limit(1).get()

  return userRes.data[0] || null
}

async function markSandboxOrderPaid(order) {
  const paidTime = Date.now()
  const transactionId = `SANDBOX${paidTime}`

  await ordersCollection.doc(order._id).update({
    data: {
      status: 'PAID',
      tradeState: 'SUCCESS',
      payMode: 'sandbox',
      transactionId,
      paidTime,
      updateTime: paidTime
    }
  })

  await usersCollection.where({
    _openid: order._openid
  }).update({
    data: {
      isPaid: true,
      paidTime,
      lastPayOrderNo: order.outTradeNo,
      lastPayTransactionId: transactionId,
      lastPayMode: 'sandbox',
      updateTime: db.serverDate()
    }
  })

  return getUserByOpenid(order._openid)
}

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext()
  const openid = wxContext.OPENID
  const outTradeNo = event.outTradeNo

  if (!openid) {
    return {
      code: -1,
      paid: false,
      message: '请先登录后再查询支付结果'
    }
  }

  if (!outTradeNo) {
    return {
      code: -1,
      paid: false,
      message: '缺少商户订单号'
    }
  }

  try {
    const orderRes = await ordersCollection.where({
      _openid: openid,
      outTradeNo
    }).limit(1).get()

    if (!orderRes.data.length) {
      return {
        code: -1,
        paid: false,
        message: '订单不存在'
      }
    }

    const order = orderRes.data[0]
    if (order.status === 'PAID') {
      const userInfo = await getUserByOpenid(openid)
      return {
        code: 0,
        sandbox: true,
        paid: true,
        tradeState: 'SUCCESS',
        userInfo,
        message: '支付成功'
      }
    }

    if (!event.sandboxConfirm) {
      return {
        code: 0,
        sandbox: true,
        paid: false,
        tradeState: order.tradeState || 'NOTPAY',
        order,
        message: '沙箱订单待支付'
      }
    }

    const userInfo = await markSandboxOrderPaid(order)
    return {
      code: 0,
      sandbox: true,
      paid: true,
      tradeState: 'SUCCESS',
      userInfo,
      message: '支付成功'
    }
  } catch (err) {
    console.error('[queryTreatmentPayment] sandbox failed', err)
    return {
      code: -1,
      paid: false,
      error: err,
      message: err.message || '查询沙箱支付结果失败'
    }
  }
}
