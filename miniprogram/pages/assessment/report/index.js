// pages/assessment/report/index.js
const app = getApp()

Page({
  data: {
    thiScore: 0,
    vasScore: 0,
    gradeLevel: 1,
    gradeText: '',
    analysis: '',
    recommendations: [],
    testTime: '',
    saving: false
  },

  onLoad(options) {
    // 从URL参数或全局数据获取评估结果
    const assessment = app.globalData.assessment || {}

    const thiScore = parseInt(options.score) || (assessment.thi && assessment.thi.thiScore) || 0
    const vasScore = assessment.vas && assessment.vas.vas || 0

    // 格式化检测时间
    const testTime = assessment.thi && assessment.thi.testTime
      ? this.formatDate(assessment.thi.testTime)
      : this.formatDate(new Date().getTime())

    // 计算等级和分析
    const gradeInfo = this.calculateGrade(thiScore)
    const analysis = this.generateAnalysis(thiScore, vasScore, gradeInfo)
    const recommendations = this.generateRecommendations(thiScore, vasScore)

    this.setData({
      thiScore,
      vasScore,
      gradeLevel: gradeInfo.level,
      gradeText: gradeInfo.text,
      analysis,
      recommendations,
      testTime
    })
  },

  // 计算THI等级
  calculateGrade(score) {
    if (score <= 16) {
      return { level: 1, text: '轻微耳鸣 (Grade 1)' }
    } else if (score <= 36) {
      return { level: 2, text: '轻度耳鸣 (Grade 2)' }
    } else if (score <= 56) {
      return { level: 3, text: '中度耳鸣 (Grade 3)' }
    } else {
      return { level: 4, text: '重度耳鸣 (Grade 4)' }
    }
  },

  // 生成分析内容
  generateAnalysis(thiScore, vasScore, gradeInfo) {
    const vasText = vasScore <= 3 ? '较轻' : vasScore <= 6 ? '中等' : '较重'

    const analyses = {
      1: '您的耳鸣症状较轻，对日常生活影响较小。建议保持良好的生活习惯，避免长时间处于噪声环境中。',
      2: `您的耳鸣症状为轻度，VAS烦躁度${vasText}。耳鸣已开始对您的生活产生一定影响，建议进行声治疗干预。`,
      3: `您的耳鸣症状为中度，VAS烦躁度${vasText}。耳鸣对您的睡眠和注意力产生了较明显影响，建议及时进行专业的声治疗，并配合心理疏导。`,
      4: `您的耳鸣症状为重度，VAS烦躁度${vasText}。耳鸣已经严重影响了您的日常生活和工作，强烈建议立即寻求专业医疗帮助，进行综合治疗。`
    }

    return analyses[gradeInfo.level] || analyses[1]
  },

  // 生成诊疗建议
  generateRecommendations(thiScore, vasScore) {
    const baseRecommendations = [
      '保持规律作息，每天保证7-8小时睡眠。',
      '避免过度劳累和长时间接触噪声环境。'
    ]

    const levelRecommendations = {
      1: [
        '可以进行轻度的白噪音掩蔽训练，帮助大脑适应耳鸣声音。'
      ],
      2: [
        '建议使用窄带噪音进行掩蔽治疗，每日2次，每次30分钟。',
        '尝试放松训练，如冥想或深呼吸练习。'
      ],
      3: [
        '建议使用定制化的声治疗方案，每日3-4次。',
        '配合认知行为疗法(CBT)，调整对耳鸣的认知。',
        '保持适度运动，如散步、瑜伽等有助于缓解症状。'
      ],
      4: [
        '强烈建议寻求耳鼻喉科专家的全面评估。',
        '可能需要佩戴助听器或耳鸣掩蔽器。',
        '结合药物和心理治疗，进行综合干预。',
        '避免咖啡因、酒精等可能加重症状的刺激物。'
      ]
    }

    return [...baseRecommendations, ...(levelRecommendations[thiScore <= 16 ? 1 : thiScore <= 36 ? 2 : thiScore <= 56 ? 3 : 4] || [])]
  },

  // 格式化日期
  formatDate(timestamp) {
    const date = new Date(timestamp)
    const year = date.getFullYear()
    const month = String(date.getMonth() + 1).padStart(2, '0')
    const day = String(date.getDate()).padStart(2, '0')
    return `${year}-${month}-${day}`
  },

  // 查看治疗方案
  onViewPlan() {
    wx.switchTab({
      url: '/pages/treatment/list/index'
    })
  },

  // 分享报告
  onHome() {
    wx.switchTab({
      url: '/pages/health/dashboard/index'
    })
  },

  // 保存至档案
  async onSaveRecord() {
    if (this.data.saving) return

    this.setData({ saving: true })

    try {
      // 获取用户信息
      const userInfo = app.globalData.userInfo
      if (!userInfo || !userInfo._openid) {
        // 保存当前页面路径和参数,用于登录后返回
        const pages = getCurrentPages()
        const currentPage = pages[pages.length - 1]
        const route = currentPage.route
        const options = currentPage.options || {}
        
        // 构建完整的URL参数
        const queryString = Object.keys(options).map(key => `${key}=${options[key]}`).join('&')
        const fullPath = queryString ? `/${route}?${queryString}` : `/${route}`
        
        // 保存返回路径到全局数据
        app.globalData.loginRedirectPath = fullPath
        
        wx.showToast({
          title: '请先登录',
          icon: 'none'
        })
        
        // 延迟跳转,让提示显示
        setTimeout(() => {
          wx.switchTab({
            url: '/pages/profile/index/index'
          })
        }, 800)
        
        this.setData({ saving: false })
        return
      }

      // 构建档案记录
      const recordData = {
        userId: userInfo._openid,
        testTime: new Date().getTime(),
        vasScore: this.data.vasScore,
        thiScore: this.data.thiScore,
        grade: this.data.gradeLevel,
        answers: app.globalData.assessment || {}
      }

      // 调用云函数保存记录
      const res = await wx.cloud.callFunction({
        name: 'saveDetectionRecord',
        data: recordData
      })

      if (res.result.code === 0) {
        wx.showToast({
          title: '保存成功',
          icon: 'success'
        })

        // 清除临时评估数据
        app.globalData.assessment = null

        // 延迟跳转
        setTimeout(() => {
          wx.switchTab({
            url: '/pages/health/history/index'
          })
        }, 1500)
      } else {
        throw new Error(res.result.message)
      }
    } catch (err) {
      console.error('[保存档案] 失败', err)
      wx.showToast({
        title: '保存失败，请重试',
        icon: 'none'
      })
    } finally {
      this.setData({ saving: false })
    }
  }
})
