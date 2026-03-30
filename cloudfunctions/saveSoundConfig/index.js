// 云函数入口文件
const cloud = require('wx-server-sdk')

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
})

const db = cloud.database()
const soundConfigCollection = db.collection('sound_configs')

// 云函数入口函数
exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext()
  const openid = wxContext.OPENID
  const { name, config, createTime } = event

  try {
    // 保存音声配置
    const res = await soundConfigCollection.add({
      data: {
        _openid: openid,
        name: name,
        config: config,
        createTime: createTime,
        updateTime: createTime
      }
    })

    return {
      code: 0,
      success: true,
      data: { _id: res._id },
      message: 'success'
    }
  } catch (err) {
    console.error('[保存音声配置] 失败', err)
    return {
      code: -1,
      success: false,
      error: err,
      message: 'save failed'
    }
  }
}
