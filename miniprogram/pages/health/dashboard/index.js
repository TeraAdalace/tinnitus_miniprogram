// pages/health/dashboard/index.js
const app = getApp()

Page({
  data: {
    loading: false,
    isLogin: false,
    latestRecord: null,
    lastTestTime: '',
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
        loading: false
      })
    } else {
      // 已登录,加载最新检测记录
      console.log('[仪表台] 已登录,开始加载记录')
      this.loadLatestRecord()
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
            loading: false
          })
        } else {
          // 无记录
          console.log('[仪表台] 无检测记录')
          this.setData({
            latestRecord: null,
            loading: false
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
        loading: false
      })
    }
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