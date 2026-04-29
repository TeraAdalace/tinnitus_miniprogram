const cloud = require('wx-server-sdk')

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
})

const db = cloud.database()
const _ = db.command
const STATS_COLLECTION = 'treatment_duration_stats'
const LOG_COLLECTION = 'treatment_duration_logs'

function getWeekRange(date = new Date()) {
  const now = new Date(date)
  const day = (now.getDay() + 6) % 7
  const weekStart = new Date(now)
  weekStart.setHours(0, 0, 0, 0)
  weekStart.setDate(weekStart.getDate() - day)

  const weekEnd = new Date(weekStart)
  weekEnd.setDate(weekEnd.getDate() + 7)
  weekEnd.setMilliseconds(weekEnd.getMilliseconds() - 1)

  return { weekStart, weekEnd }
}

async function getUserStats(collection, openid) {
  const queryRes = await collection.where({ _openid: openid }).limit(1).get()
  return (queryRes.data && queryRes.data[0]) || null
}

async function getWeeklyDuration(openid, weekStart, weekEnd) {
  const logCollection = db.collection(LOG_COLLECTION)
  const where = {
    _openid: openid,
    playTime: _.gte(weekStart).and(_.lte(weekEnd))
  }

  let skip = 0
  let total = 0
  let hasMore = true

  while (hasMore) {
    const res = await logCollection.where(where).field({ duration: true }).skip(skip).limit(100).get()
    const list = res.data || []
    total += list.reduce((sum, item) => sum + (Number(item.duration) || 0), 0)
    skip += list.length
    hasMore = list.length === 100
  }

  return total
}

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

  const statsCollection = db.collection(STATS_COLLECTION)

  try {
    if (event.action === 'getWeekly') {
      const { weekStart, weekEnd } = getWeekRange(new Date())
      const goalDuration = Math.max(1, parseInt(event.goalSeconds, 10) || (14 * 3600))
      const weeklyDuration = await getWeeklyDuration(openid, weekStart, weekEnd)
      const percent = Math.min(100, Math.max(0, Math.round((weeklyDuration / goalDuration) * 100)))

      return {
        code: 0,
        success: true,
        data: {
          weeklyDuration,
          goalDuration,
          percent,
          weekStart: weekStart.getTime(),
          weekEnd: weekEnd.getTime()
        },
        message: '获取成功'
      }
    }

    const current = await getUserStats(statsCollection, openid)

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
        await statsCollection.doc(current._id).update({
          data: {
            totalDuration: _.inc(duration),
            sessionCount: _.inc(1),
            lastDuration: duration,
            lastPlayTime: db.serverDate(),
            updateTime: db.serverDate()
          }
        })
      } else {
        await statsCollection.add({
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
      }

      await db.collection(LOG_COLLECTION).add({
        data: {
          _openid: openid,
          openid,
          duration,
          playTime: db.serverDate(),
          createTime: db.serverDate()
        }
      })

      const totalDuration = (current ? (current.totalDuration || 0) : 0) + duration
      const sessionCount = (current ? (current.sessionCount || 0) : 0) + 1

      return {
        code: 0,
        success: true,
        data: {
          totalDuration,
          sessionCount
        },
        message: current ? '更新成功' : '创建并更新成功'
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
