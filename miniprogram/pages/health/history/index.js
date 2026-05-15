// pages/health/history/index.js
const app = getApp()

Page({
  data: {
    currentTab: '0',
    detectionRecords: [],
    frequencyRecords: [],
    latestFreq: 0,
    avgFreq: 0,
    loading: true,
    isLogin: false,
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
    // 每次显示页面时检查登录状态并刷新记录
    this.checkLoginAndLoad()
  },

  // 检查登录状态并加载记录
  checkLoginAndLoad() {
    const userInfo = app.globalData.userInfo
    const isLogin = userInfo && userInfo._openid

    this.setData({ isLogin })

    if (!isLogin) {
      // 未登录，清空记录
      this.setData({
        detectionRecords: [],
        frequencyRecords: [],
        loading: false
      })
    } else {
      // 已登录，加载该用户的检测记录
      this.loadDetectionRecords()
      this.loadFrequencyRecords()
    }
  },

  // 加载检测记录
  async loadDetectionRecords() {
    this.setData({ loading: true })

    try {
      const res = await wx.cloud.callFunction({
        name: 'getDetectionRecords'
      })

      if (res.result.code === 0) {
        const records = res.result.data || []

        // 格式化时间
        const formattedRecords = records.map(record => ({
          ...record,
          testTime: this.formatDate(record.testTime)
        }))

        this.setData({
          detectionRecords: formattedRecords,
          loading: false
        })
      } else {
        throw new Error(res.result.message)
      }
    } catch (err) {
      console.error('[加载检测记录] 失败', err)
      wx.showToast({
        title: '加载失败，请重试',
        icon: 'none'
      })
      this.setData({
        detectionRecords: [],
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

    return `${year}-${month}-${day}`
  },

  // 选项卡切换
  onTabsChange(e) {
    const tabValue = e.detail.value
    this.setData({ currentTab: tabValue })

    // 切换到检测频率标签时加载频率数据
    if (tabValue === '1' && this.data.isLogin) {
      this.loadFrequencyRecords()
    }
  },

  // 跳转到报告页
  onGoReport(e) {
    const record = e.currentTarget.dataset.record

    if (!record || !record._id) {
      wx.showToast({
        title: '记录数据异常',
        icon: 'none'
      })
      return
    }

    // 构建报告页需要的评估数据
    const assessmentData = {
      thi: {
        thiScore: record.thiScore,
        vasScore: record.vasScore,
        grade: record.grade,
        testTime: record.testTime,
        answers: record.answers || {}
      }
    }

    // 保存到全局数据
    app.globalData.assessment = assessmentData

    // 跳转到报告页
    wx.navigateTo({
      url: `/pages/assessment/report/index?recordId=${record._id}&score=${record.thiScore}&grade=${record.grade}`
    })
  },

  // 跳转到登录页
  onGoLogin() {
    // 获取当前页面路径
    const pages = getCurrentPages()
    const currentPage = pages[pages.length - 1]
    const route = currentPage.route

    // 保存当前页面路径到全局数据
    app.globalData.loginRedirectPath = `/${route}`

    // 跳转到登录页
    wx.switchTab({
      url: '/pages/profile/index/index'
    })
  },

  // 加载频率检测记录
  async loadFrequencyRecords() {
    this.setData({ loading: true })

    try {
      const res = await wx.cloud.callFunction({
        name: 'getFrequencyRecords'
      })

      if (res.result.code === 0) {
        const records = res.result.data || []

        // 格式化时间，保留原始时间戳用于排序
        const formattedRecords = records.map(record => {
          const frequency = Number(record.frequency) || 0
          const freqPercentage = this.getFreqPercentage(frequency)
          const freqColor = this.getFreqColor(frequency)

          return {
            ...record,
            frequency,
            testTimeRaw: record.testTime,
            testTime: this.formatDate(record.testTime),
            freqTheme: this.getFreqTheme(frequency),
            freqLabel: this.getFreqLabel(frequency),
            freqColor,
            freqPercentage,
            freqBarStyle: `width: ${freqPercentage}%; background: ${freqColor};`
          }
        }).sort((a, b) => b.testTimeRaw - a.testTimeRaw)


        // 计算统计数据
        let latestFreq = 0
        let avgFreq = 0

        if (formattedRecords.length > 0) {
          latestFreq = formattedRecords[0].frequency
          avgFreq = Math.round(formattedRecords.reduce((sum, r) => sum + r.frequency, 0) / formattedRecords.length)
        }

        this.setData({
          frequencyRecords: formattedRecords,
          latestFreq,
          avgFreq,
          loading: false
        })
      } else {
        throw new Error(res.result.message)
      }
    } catch (err) {
      console.error('[加载频率记录] 失败', err)
      wx.showToast({
        title: '加载失败，请重试',
        icon: 'none'
      })
      this.setData({
        frequencyRecords: [],
        latestFreq: 0,
        avgFreq: 0,
        loading: false
      })
    }
  },

  // 获取频率标签
  getFreqLabel(frequency) {
    if (frequency < 500) return '低频'
    if (frequency < 2000) return '中频'
    return '高频'
  },

  // 获取频率主题色
  getFreqTheme(frequency) {
    if (frequency < 500) return 'success'
    if (frequency < 2000) return 'primary'
    return 'warning'
  },

  // 获取频率颜色
  getFreqColor(frequency) {
    if (frequency < 500) return '#00A870'
    if (frequency < 2000) return '#0052D9'
    return '#ED7B2F'
  },

  // 获取频率百分比（用于进度条）
  getFreqPercentage(frequency) {
    const minFreq = 125
    const maxFreq = 8000
    return ((frequency - minFreq) / (maxFreq - minFreq)) * 100
  }
})

