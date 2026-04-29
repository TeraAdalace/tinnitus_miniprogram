// 云函数入口文件
const cloud = require('wx-server-sdk')

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
})

const db = cloud.database()

// 云函数入口函数
exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext()
  const openid = wxContext.OPENID
  const { id } = event

  try {
    // 先查询是否存在该配置，并验证所有权
    const res = await db.collection('sound_configs')
      .doc(id)
      .get()

    if (!res.data) {
      return {
        code: -1,
        success: false,
        message: '配置不存在'
      }
    }

    // 验证是否为当前用户的配置
    if (res.data._openid !== openid) {
      return {
        code: -1,
        success: false,
        message: '无权删除'
      }
    }

    // 删除配置
    await db.collection('sound_configs')
      .doc(id)
      .remove()

    return {
      code: 0,
      success: true,
      message: '删除成功'
    }
  } catch (err) {
    console.error('[删除音声配置] 失败', err)
    return {
      code: -1,
      success: false,
      error: err,
      message: 'delete failed'
    }
  }
}
