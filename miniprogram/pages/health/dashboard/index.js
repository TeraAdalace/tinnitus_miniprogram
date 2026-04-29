// pages/health/dashboard/index.js
const app = getApp()

const DEFAULT_TREND_ITEMS = [
  { label: '--', score: 0, height: 20, barClass: 'bar-1', active: false, hasData: false },
  { label: '--', score: 0, height: 20, barClass: 'bar-2', active: false, hasData: false },
  { label: '--', score: 0, height: 20, barClass: 'bar-3', active: false, hasData: false },
  { label: '--', score: 0, height: 20, barClass: 'bar-4', active: false, hasData: false },
  { label: '--', score: 0, height: 20, barClass: 'bar-5', active: true, hasData: false }
]

Page({
  data: {
    loading: false,
    isLogin: false,
    latestRecord: null,
    lastTestTime: '',
    weeklyGoalSeconds: 14 * 3600,
    weeklyCompliancePercent: 0,
    weeklyComplianceText: '0%',
    weeklyGoalHoursText: '14',
    weeklyPlayedHoursText: '0',
    thiTrendItems: DEFAULT_TREND_ITEMS.map(item => ({ ...item })),
    gradeTexts: {
      1: '轻微',
      2: '轻度',
      3: '中度',
      4: '重度'
    }
  },

  onLoad() {
    this.checkLoginAndLoad()
  },

  onShow() {
    // 每次显示页面时刷新数据
    this.checkLoginAndLoad()
  },

  onReady() {
    this.renderThiTrendChart()
  },


  // 检查登录状态并加载最新记录
  checkLoginAndLoad() {
    const userInfo = app.globalData.userInfo
    const isLogin = userInfo && userInfo._openid

    console.log('[仪表台] 检查登录状态:', { userInfo, isLogin })
    this.setData({ isLogin })

    if (!isLogin) {
      // 未登录,清空数据
      console.log('[仪表台] 未登录,清空数据')
      this.setData({
        latestRecord: null,
        loading: false,
        weeklyCompliancePercent: 0,
        weeklyComplianceText: '0%',
        weeklyGoalHoursText: this.formatHourText(this.data.weeklyGoalSeconds),
        weeklyPlayedHoursText: '0',
        thiTrendItems: this.getDefaultTrendItems()
      }, () => {
        this.renderThiTrendChart()
      })
    } else {
      // 已登录,加载最新检测记录
      console.log('[仪表台] 已登录,开始加载记录')
      this.loadLatestRecord()
      this.loadWeeklyTreatmentProgress()
    }
  },

  // 加载最新检测记录
  async loadLatestRecord() {
    console.log('[仪表台] 开始加载最新记录')
    this.setData({ loading: true })

    try {
      const res = await wx.cloud.callFunction({
        name: 'getDetectionRecords'
      })

      console.log('[仪表台] 云函数返回结果:', res)

      if (res.result && res.result.code === 0) {
        const records = res.result.data || []
        console.log('[仪表台] 检测记录数据:', records)

        if (records.length > 0) {
          // 按测试时间降序排序,获取最新的一条
          const sortedRecords = records.sort((a, b) => b.testTime - a.testTime)
          const latestRecord = sortedRecords[0]

          console.log('[仪表台] 最新记录:', latestRecord)

          this.setData({
            latestRecord: {
              thiScore: latestRecord.thiScore,
              vasScore: latestRecord.vasScore,
              grade: latestRecord.grade
            },
            lastTestTime: this.formatDate(latestRecord.testTime),
            thiTrendItems: this.buildThiTrendItems(records),
            loading: false
          }, () => {
            this.renderThiTrendChart()
          })
        } else {
          // 无记录
          console.log('[仪表台] 无检测记录')
          this.setData({
            latestRecord: null,
            thiTrendItems: this.getDefaultTrendItems(),
            loading: false
          }, () => {
            this.renderThiTrendChart()
          })
        }
      } else {
        console.error('[仪表台] 云函数返回错误:', res.result)
        throw new Error(res.result ? res.result.message : '云函数返回异常')
      }
    } catch (err) {
      console.error('[仪表台] 加载最新记录失败:', err)
      wx.showToast({
        title: '加载失败，请重试',
        icon: 'none'
      })
      this.setData({
        latestRecord: null,
        thiTrendItems: this.getDefaultTrendItems(),
        loading: false
      }, () => {
        this.renderThiTrendChart()
      })
    }
  },

  // 加载本周治疗进度
  async loadWeeklyTreatmentProgress() {
    try {
      const res = await wx.cloud.callFunction({
        name: 'updateTreatmentDuration',
        data: {
          action: 'getWeekly',
          goalSeconds: this.data.weeklyGoalSeconds
        }
      })

      if (!res.result || res.result.code !== 0) {
        throw new Error((res.result && res.result.message) || '读取周进度失败')
      }

      const weeklyPlayedSeconds = (res.result.data && res.result.data.weeklyDuration) || 0
      const weeklyGoalSeconds = (res.result.data && res.result.data.goalDuration) || this.data.weeklyGoalSeconds
      const weeklyCompliancePercent = Math.min(100, Math.max(0, Math.round((weeklyPlayedSeconds / Math.max(1, weeklyGoalSeconds)) * 100)))

      this.setData({
        weeklyCompliancePercent,
        weeklyComplianceText: `${weeklyCompliancePercent}%`,
        weeklyGoalHoursText: this.formatHourText(weeklyGoalSeconds),
        weeklyPlayedHoursText: this.formatHourText(weeklyPlayedSeconds)
      })
    } catch (err) {
      console.error('[仪表台] 加载本周治疗进度失败:', err)
      this.setData({
        weeklyCompliancePercent: 0,
        weeklyComplianceText: '0%',
        weeklyGoalHoursText: this.formatHourText(this.data.weeklyGoalSeconds),
        weeklyPlayedHoursText: '0'
      })
    }
  },

  getDefaultTrendItems() {
    return DEFAULT_TREND_ITEMS.map(item => ({ ...item }))
  },

  buildThiTrendItems(records = []) {
    if (!Array.isArray(records) || records.length === 0) {
      return this.getDefaultTrendItems()
    }

    const dailyLatestMap = {}
    records.forEach(item => {
      if (!item || !item.testTime) {
        return
      }
      const date = new Date(item.testTime)
      if (Number.isNaN(date.getTime())) {
        return
      }
      const key = `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`
      const old = dailyLatestMap[key]
      if (!old || Number(item.testTime) > Number(old.testTime)) {
        dailyLatestMap[key] = item
      }
    })

    const dailyList = Object.values(dailyLatestMap)
      .sort((a, b) => Number(b.testTime) - Number(a.testTime))
      .slice(0, 5)
      .reverse()

    if (dailyList.length === 0) {
      return this.getDefaultTrendItems()
    }

    const barClasses = ['bar-1', 'bar-2', 'bar-3', 'bar-4', 'bar-5']
    const placeholders = this.getDefaultTrendItems().slice(0, Math.max(0, 5 - dailyList.length))
    const source = placeholders.concat(dailyList)

    return source.map((item, index) => {
      if (!item || item.label === '--') {
        return {
          ...this.getDefaultTrendItems()[index],
          barClass: barClasses[index],
          active: index === 4
        }
      }

      const date = new Date(item.testTime)
      const score = Math.min(100, Math.max(0, Number(item.thiScore) || 0))
      const height = Math.max(20, Math.round(20 + score * 0.8))
      const month = date.getMonth() + 1
      const day = date.getDate()

      return {
        label: `${month}/${day}`,
        score,
        height,
        barClass: barClasses[index],
        active: index === 4,
        hasData: true
      }
    })
  },

  renderThiTrendChart() {
    const items = Array.isArray(this.data.thiTrendItems) ? this.data.thiTrendItems : []

    const query = wx.createSelectorQuery().in(this)
    query.select('.trend-canvas').boundingClientRect(rect => {
      if (!rect || !rect.width || !rect.height) {
        return
      }

      const ctx = wx.createCanvasContext('thiTrendCanvas', this)
      const width = rect.width
      const height = rect.height
      const paddingLeft = 16
      const paddingRight = 16
      const topPadding = 12
      const bottomPadding = 8
      const drawWidth = width - paddingLeft - paddingRight
      const drawHeight = height - topPadding - bottomPadding
      const slotCount = Math.max(2, items.length)
      const stepX = drawWidth / (slotCount - 1)

      ctx.clearRect(0, 0, width, height)

      const points = items
        .map((item, index) => ({ item, index }))
        .filter(({ item }) => item && item.hasData)
        .map(({ item, index }) => {
          const score = Math.min(100, Math.max(0, Number(item.score) || 0))
          const x = paddingLeft + stepX * index
          const y = topPadding + (1 - score / 100) * drawHeight
          return { x, y }
        })

      if (points.length >= 2) {
        ctx.beginPath()
        ctx.moveTo(points[0].x, height - bottomPadding)
        points.forEach(point => {
          ctx.lineTo(point.x, point.y)
        })
        ctx.lineTo(points[points.length - 1].x, height - bottomPadding)
        ctx.closePath()

        const areaGradient = ctx.createLinearGradient(0, topPadding, 0, height - bottomPadding)
        areaGradient.addColorStop(0, 'rgba(255, 255, 255, 0.95)')
        areaGradient.addColorStop(1, 'rgba(0, 82, 217, 0.35)')
        ctx.setFillStyle(areaGradient)
        ctx.fill()

        ctx.beginPath()
        ctx.setStrokeStyle('#0052D9')
        ctx.setLineWidth(2)
        points.forEach((point, idx) => {
          if (idx === 0) {
            ctx.moveTo(point.x, point.y)
          } else {
            ctx.lineTo(point.x, point.y)
          }
        })
        ctx.stroke()
      }

      points.forEach(point => {
        ctx.beginPath()
        ctx.arc(point.x, point.y, 3.5, 0, Math.PI * 2)
        ctx.setFillStyle('#0052D9')
        ctx.fill()
      })

      ctx.draw()
    }).exec()
  },

  // 格式化日期
  formatDate(timestamp) {
    if (!timestamp) return ''

    const date = new Date(timestamp)
    const year = date.getFullYear()
    const month = String(date.getMonth() + 1).padStart(2, '0')
    const day = String(date.getDate()).padStart(2, '0')

    return `(${year}-${month}-${day})`
  },

  formatHourText(seconds) {
    const hours = Math.max(0, Number(seconds) || 0) / 3600
    if (hours >= 10) {
      return `${Math.round(hours * 10) / 10}`.replace(/\.0$/, '')
    }
    return `${hours.toFixed(1)}`.replace(/\.0$/, '')
  },

  onGoVas() {
    wx.navigateTo({
      url: '/pages/assessment/vas/index'
    });
  },

  onGoHistory() {
    wx.navigateTo({
      url: '/pages/health/history/index',
    });
  },

  onGoTreatment() {
    wx.switchTab({
      url: '/pages/treatment/list/index',
    });
  },
  onGoFrequency() {
    wx.navigateTo({
      url: '/pages/assessment/frequency/index',
    });
  }
});