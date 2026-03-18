// pages/assessment/vas/vas.js
Page({
  data: {
    vasValue: 0,
    duration: '',
    frequency: ''
  },

  onLoad(options) {
    // 可以从上一页获取数据
    if (options.vasValue) {
      this.setData({
        vasValue: parseInt(options.vasValue)
      })
    }
  },

  // VAS滑动条变化
  onVasChange(e) {
    this.setData({
      vasValue: e.detail.value
    })
  },

  // 持续时间选择
  onDurationChange(e) {
    this.setData({
      duration: e.detail.value
    })
  },

  // 频率选择
  onFrequencyChange(e) {
    this.setData({
      frequency: e.detail.value
    })
  },

  // 下一步
  onNext() {
    // 验证数据
    if (!this.data.duration || !this.data.frequency) {
      wx.showToast({
        title: '请完成所有评估项',
        icon: 'none'
      })
      return
    }

    // 收集评估数据
    const assessmentData = {
      vas: this.data.vasValue,
      duration: this.data.duration,
      frequency: this.data.frequency,
      timestamp: new Date().getTime()
    }

    // 可以存储到本地或全局数据
    getApp().globalData.assessment = getApp().globalData.assessment || {}
    getApp().globalData.assessment.vas = assessmentData

    // 跳转到下一页（THI评估）
    wx.navigateTo({
      url: '/pages/assessment/thi/index'
    })
  }
})
