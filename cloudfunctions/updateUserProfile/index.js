// 云函数入口文件
const cloud = require('wx-server-sdk')

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
})

const db = cloud.database()
const usersCollection = db.collection('users')

// 云函数入口函数
exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext()
  const openid = wxContext.OPENID
  const updateData = event

  try {
    // 构建更新数据（只更新提供的字段）
    const updateFields = {}
    
    if (updateData.avatar) {
      updateFields.avatar = updateData.avatar
    }
    if (updateData.nickname) {
      updateFields.nickname = updateData.nickname
    }
    if (updateData.phone) {
      updateFields.phone = updateData.phone
    }
    if (updateData.gender) {
      updateFields.gender = updateData.gender
    }
    if (updateData.isPaid !== undefined) {
      updateFields.isPaid = !!updateData.isPaid
    }
    if (Object.prototype.hasOwnProperty.call(updateData, 'paidTime')) {
      updateFields.paidTime = updateData.paidTime
    }

    // 添加更新时间
    updateFields.updateTime = db.serverDate()

    // 更新用户信息
    const res = await usersCollection.where({
      _openid: openid
    }).update({
      data: updateFields
    })

    if (res.stats.updated > 0) {
      // 查询更新后的用户信息
      const userRes = await usersCollection.where({
        _openid: openid
      }).get()

      return {
        code: 0,
        data: userRes.data[0],
        message: 'update success'
      }
    } else {
      return {
        code: -1,
        message: 'user not found'
      }
    }
  } catch (err) {
    console.error(err)
    return {
      code: -1,
      error: err,
      message: 'update failed'
    }
  }
}
