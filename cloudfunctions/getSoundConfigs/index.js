// 云函数入口文件
const cloud = require('wx-server-sdk')

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
})

const db = cloud.database()
const _ = db.command

// 云函数入口函数
exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext()
  const openid = wxContext.OPENID

  try {
    // 获取当前用户的所有音声配置，按创建时间倒序排列
    const res = await db.collection('sound_configs')
      .where({
        _openid: openid
      })
      .orderBy('createTime', 'desc')
      .get()

    return {
      code: 0,
      success: true,
      data: res.data,
      message: 'success'
    }
  } catch (err) {
    console.error('[获取音声配置] 失败', err)
    return {
      code: -1,
      success: false,
      error: err,
      message: 'get failed'
    }
  }
}
