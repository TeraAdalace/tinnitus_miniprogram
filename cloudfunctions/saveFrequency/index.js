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

  const { frequency, volume, testTime } = event

  try {
    // 创建频率检测记录
    const recordData = {
      _openid: openid,
      openid: openid,
      frequency: frequency || 1000,
      volume: volume || 70,
      testTime: testTime || db.serverDate(),
      createTime: db.serverDate()
    }

    const result = await frequencyCollection.add({
      data: recordData
    })

    return {
      success: true,
      code: 0,
      data: {
        _id: result._id,
        ...recordData
      },
      message: 'save success'
    }
  } catch (err) {
    console.error(err)
    return {
      success: false,
      code: -1,
      error: err,
      message: 'save failed'
    }
  }
}
