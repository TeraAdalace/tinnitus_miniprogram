const cloud = require('wx-server-sdk')

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
})

const db = cloud.database()
const _ = db.command
const COLLECTION = 'treatment_duration_stats'

exports.main = async (event = {}) => {
  const wxContext = cloud.getWXContext()
  const openid = wxContext.OPENID

  if (!openid) {
    return {
      code: -1,
      success: false,
      message: '未获取到用户身份'
    }
  }

  const collection = db.collection(COLLECTION)

  try {
    const queryRes = await collection.where({ _openid: openid }).limit(1).get()
    const current = (queryRes.data && queryRes.data[0]) || null

    if (event.action === 'add') {
      const duration = Math.max(0, parseInt(event.duration, 10) || 0)
      if (!duration) {
        return {
          code: 0,
          success: true,
          data: {
            totalDuration: current ? (current.totalDuration || 0) : 0,
            sessionCount: current ? (current.sessionCount || 0) : 0
          },
          message: '无需更新'
        }
      }

      if (current) {
        await collection.doc(current._id).update({
          data: {
            totalDuration: _.inc(duration),
            sessionCount: _.inc(1),
            lastDuration: duration,
            lastPlayTime: db.serverDate(),
            updateTime: db.serverDate()
          }
        })

        const totalDuration = (current.totalDuration || 0) + duration
        const sessionCount = (current.sessionCount || 0) + 1

        return {
          code: 0,
          success: true,
          data: {
            totalDuration,
            sessionCount
          },
          message: '更新成功'
        }
      }

      await collection.add({
        data: {
          _openid: openid,
          openid,
          totalDuration: duration,
          sessionCount: 1,
          lastDuration: duration,
          lastPlayTime: db.serverDate(),
          createTime: db.serverDate(),
          updateTime: db.serverDate()
        }
      })

      return {
        code: 0,
        success: true,
        data: {
          totalDuration: duration,
          sessionCount: 1
        },
        message: '创建并更新成功'
      }
    }

    return {
      code: 0,
      success: true,
      data: {
        totalDuration: current ? (current.totalDuration || 0) : 0,
        sessionCount: current ? (current.sessionCount || 0) : 0
      },
      message: '获取成功'
    }
  } catch (error) {
    console.error('[治疗时长记录] 失败', error)
    return {
      code: -1,
      success: false,
      error,
      message: '操作失败'
    }
  }
}
