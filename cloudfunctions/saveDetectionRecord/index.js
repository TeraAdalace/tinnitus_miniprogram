// 云函数入口文件
const cloud = require('wx-server-sdk')

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
})

const db = cloud.database()
const recordsCollection = db.collection('detection_records')

// 云函数入口函数
exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext()
  const openid = wxContext.OPENID

  const { userId, testTime, vasScore, thiScore, grade, answers } = event

  try {
    // 创建检测记录
    const recordData = {
      _openid: openid,
      userId: openid,
      testTime: testTime || db.serverDate(),
      vasScore: vasScore || 0,
      thiScore: thiScore || 0,
      grade: grade || 1,
      answers: answers || {},
      createTime: db.serverDate()
    }

    const result = await recordsCollection.add({
      data: recordData
    })

    return {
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
      code: -1,
      error: err,
      message: 'save failed'
    }
  }
}
