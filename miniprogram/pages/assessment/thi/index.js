// pages/assessment/thi/index.js
Page({
  data: {
    questions: [],
    progress: 0,
    isComplete: false
  },

  onLoad() {
    // 获取之前VAS评估的数据
    const app = getApp()
    const vasData = app.globalData.assessment && app.globalData.assessment.vas

    // 初始化THI量表题目（标准25题）
    this.setData({
      questions: this.initQuestions()
    })
  },

  // 初始化THI量表题目
  initQuestions() {
    return [
      { text: '因为耳鸣，您很难集中注意力吗？', value: '' },
      { text: '耳鸣的响度让您很难听清别人的话吗？', value: '' },
      { text: '耳鸣让您感到生气吗？', value: '' },
      { text: '耳鸣让您感到困扰吗？', value: '' },
      { text: '耳鸣让您感到绝望吗？', value: '' },
      { text: '耳鸣让您觉得无法享受生活吗？', value: '' },
      { text: '耳鸣让您感到疲倦吗？', value: '' },
      { text: '耳鸣让您感到紧张吗？', value: '' },
      { text: '耳鸣让您无法放松吗？', value: '' },
      { text: '耳鸣让您感到沮丧吗？', value: '' },
      { text: '耳鸣影响您的睡眠吗？', value: '' },
      { text: '耳鸣影响您的日常活动吗？', value: '' },
      { text: '耳鸣让您感到难以集中精力工作吗？', value: '' },
      { text: '耳鸣让您难以与人交流吗？', value: '' },
      { text: '耳鸣让您感到烦躁吗？', value: '' },
      { text: '耳鸣让您难以忍受吗？', value: '' },
      { text: '耳鸣让您感到无助吗？', value: '' },
      { text: '耳鸣让您感到悲伤吗？', value: '' },
      { text: '耳鸣让您觉得生活没有意义吗？', value: '' },
      { text: '耳鸣让您难以与他人相处吗？', value: '' },
      { text: '耳鸣让您觉得被误解吗？', value: '' },
      { text: '耳鸣让您难以集中注意力吗？', value: '' },
      { text: '耳鸣让您觉得生活充满压力吗？', value: '' },
      { text: '耳鸣让您觉得生活质量下降了吗？', value: '' },
      { text: '耳鸣让您觉得生活失控了吗？', value: '' }
    ]
  },

  // 选项变化
  onOptionChange(e) {
    const index = e.currentTarget.dataset.index
    const value = e.detail

    this.updateAnswer(index, value)
  },

  // 选择选项
  onSelectOption(e) {
    const index = e.currentTarget.dataset.index
    const value = e.currentTarget.dataset.value

    this.updateAnswer(index, value)
  },

  // 更新答案
  updateAnswer(index, value) {
    const questions = this.data.questions
    questions[index].value = value

    // 计算进度和完成状态
    const answeredCount = questions.filter(q => q.value !== '').length
    const progress = Math.round((answeredCount / 25) * 100)
    const isComplete = answeredCount === 25

    this.setData({
      questions,
      progress,
      isComplete
    })
  },

  // 计算总分
  calculateScore() {
    return this.data.questions.reduce((sum, q) => sum + parseInt(q.value || 0), 0)
  },

  // 计算等级
  calculateGrade(score) {
    if (score <= 16) return { level: 1, text: '轻微 (Grade 1)', color: '#52c41a' }
    if (score <= 36) return { level: 2, text: '轻度 (Grade 2)', color: '#1890ff' }
    if (score <= 56) return { level: 3, text: '中度 (Grade 3)', color: '#faad14' }
    return { level: 4, text: '重度 (Grade 4)', color: '#ff4d4f' }
  },

  // 上一步
  onPrev() {
    wx.navigateBack()
  },

  // 提交评估
  onSubmit() {
    if (!this.data.isComplete) {
      wx.showToast({
        title: '请完成所有题目',
        icon: 'none'
      })
      return
    }

    const score = this.calculateScore()
    const grade = this.calculateGrade(score)

    // 获取VAS数据
    const app = getApp()
    const vasData = app.globalData.assessment && app.globalData.assessment.vas || { vas: 5 }

    // 构建完整的评估数据
    const assessmentData = {
      thiScore: score,
      thiGrade: grade,
      vasScore: vasData.vas,
      vasDuration: vasData.duration,
      vasFrequency: vasData.frequency,
      answers: this.data.questions.map(q => q.value),
      testTime: new Date().getTime()
    }

    // 保存到全局数据
    app.globalData.assessment = app.globalData.assessment || {}
    app.globalData.assessment.thi = assessmentData

    // 跳转到报告页
    wx.redirectTo({
      url: '/pages/assessment/report/index'
    })
  }
})
