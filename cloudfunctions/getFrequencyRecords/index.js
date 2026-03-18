// 云函数入口文件
const cloud = require('wx-server-sdk')

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
})

const db = cloud.database()
const frequencyCollection = db.collection('frequency_records')

// 云函数入口函数
exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext()
  const openid = wxContext.OPENID

  try {
    // 查询用户的频率检测记录，按时间倒序
    const res = await frequencyCollection
      .where({
        _openid: openid
      })
      .orderBy('testTime', 'desc')
      .limit(50) // 最多返回50条记录
      .get()

    return {
      code: 0,
      data: res.data || [],
      message: 'success'
    }
  } catch (err) {
    console.error(err)
    return {
      code: -1,
      error: err,
      message: 'query failed'
    }
  }
}
