// 云函数入口文件
const cloud = require('wx-server-sdk')

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
})

const db = cloud.database()
const usersCollection = db.collection('users')
const ordersCollection = db.collection('treatment_pay_orders')

const DEFAULT_PRODUCT_NAME = process.env.TREATMENT_PRODUCT_NAME || '治疗服务开通'
const DEFAULT_TOTAL_FEE = 1500 //费用，单位为分

function buildOutTradeNo() {
  const randomSuffix = Math.random().toString(36).slice(2, 8).toUpperCase()
  return `TRTBOX${Date.now()}${randomSuffix}`.slice(0, 32)
}

function getTotalFee(event = {}) {
  const rawValue = process.env.TREATMENT_PRICE_FEN || event.totalFee || DEFAULT_TOTAL_FEE
  const totalFee = parseInt(rawValue, 10)
  return Number.isInteger(totalFee) && totalFee > 0 ? totalFee : DEFAULT_TOTAL_FEE
}

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext()
  const openid = wxContext.OPENID

  if (!openid) {
    return {
      code: -1,
      message: '请先登录后再发起支付'
    }
  }

  try {
    const userRes = await usersCollection.where({
      _openid: openid
    }).limit(1).get()

    if (!userRes.data.length) {
      return {
        code: -1,
        message: '用户不存在，请重新登录后重试'
      }
    }

    const userInfo = userRes.data[0]
    if (userInfo.isPaid) {
      return {
        code: 0,
        sandbox: true,
        alreadyPaid: true,
        userInfo,
        message: '治疗服务已开通'
      }
    }

    const totalFee = getTotalFee(event)
    const outTradeNo = buildOutTradeNo()
    const now = Date.now()
    const body = event.body || DEFAULT_PRODUCT_NAME

    const orderRes = await ordersCollection.add({
      data: {
        _openid: openid,
        userId: userInfo._id,
        productType: 'treatment_unlock',
        payMode: 'sandbox',
        body,
        outTradeNo,
        totalFee,
        status: 'SANDBOX_CREATED',
        tradeState: 'NOTPAY',
        createTime: now,
        updateTime: now
      }
    })

    return {
      code: 0,
      sandbox: true,
      orderId: orderRes._id,
      outTradeNo,
      productName: body,
      totalFee,
      amountYuan: (totalFee / 100).toFixed(2),
      message: 'sandbox order created'
    }
  } catch (err) {
    console.error('[createTreatmentPayment] sandbox failed', err)
    return {
      code: -1,
      error: err,
      message: err.message || '创建沙箱支付订单失败'
    }
  }
}
