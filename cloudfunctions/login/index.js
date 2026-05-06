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

  try {
    // 1. 查询用户是否存在
    const res = await usersCollection.where({
      _openid: openid
    }).get()

    if (res.data.length > 0) {
      // 用户存在，返回用户信息
      return {
        code: 0,
        data: res.data[0],
        message: 'login success'
      }
    } else {
      // 用户不存在，创建新用户
      const newUser = {
        _openid: openid,
        nickname: '微信用户',
        avatar: 'https://mmbiz.qpic.cn/mmbiz/icTdbqWNOwNRna42FI242Lcia07jQodd2FJGIYQfG0LAJGFxM4FbnQP6yfMxBgJ0F3YRqJCJ1aPAK2dQagdusBZg/0', // 默认头像
        phone: '',
        gender: '保密',
        isPaid: false,
        paidTime: null,
        createTime: db.serverDate(),
        updateTime: db.serverDate()
      }
      
      const addRes = await usersCollection.add({
        data: newUser
      })

      return {
        code: 0,
        data: {
          ...newUser,
          _id: addRes._id
        },
        message: 'register success'
      }
    }
  } catch (err) {
    console.error(err)
    return {
      code: -1,
      error: err,
      message: 'login failed'
    }
  }
}