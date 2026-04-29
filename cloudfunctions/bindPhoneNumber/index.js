const cloud = require('wx-server-sdk')

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
})

const db = cloud.database()
const usersCollection = db.collection('users')

exports.main = async (event) => {
  const { code } = event || {}
  const wxContext = cloud.getWXContext()
  const openid = wxContext.OPENID

  if (!code) {
    return {
      code: -1,
      message: '缺少手机号授权code'
    }
  }

  try {
    const phoneRes = await cloud.openapi.phonenumber.getPhoneNumber({
      code
    })

    const phoneInfo = (phoneRes && phoneRes.phone_info) || {}
    const phoneNumber = phoneInfo.phoneNumber || phoneInfo.purePhoneNumber || ''

    if (!phoneNumber) {
      return {
        code: -1,
        message: '获取手机号失败'
      }
    }

    await usersCollection.where({ _openid: openid }).update({
      data: {
        phone: phoneNumber,
        updateTime: db.serverDate()
      }
    })

    const userRes = await usersCollection.where({ _openid: openid }).get()

    return {
      code: 0,
      data: {
        phoneNumber,
        userInfo: userRes.data && userRes.data[0] ? userRes.data[0] : null
      },
      message: 'ok'
    }
  } catch (err) {
    console.error('[bindPhoneNumber] error:', err)
    return {
      code: -1,
      message: '绑定失败',
      error: err
    }
  }
}
