// pages/payment/treatment/index.js
const app = getApp()

Page({
  data: {
    productName: '治疗服务开通',
    priceText: '￥15',
    rights: [
      '治疗列表访问权限',
      '定制遮蔽音声创建',
      '音声播放与管理'
    ],
    from: 'profile',
    orderLoading: false,
    paying: false,
    outTradeNo: '',
    orderStatus: '待创建',
    errorMessage: ''
  },

  onLoad(options = {}) {
    this.setData({
      from: options.from || 'profile'
    })
    this.createSandboxOrder()
  },

  getRedirectUrl() {
    return this.data.from === 'treatment' ? '/pages/treatment/list/index' : '/pages/profile/index/index'
  },

  ensureLoggedIn() {
    const userInfo = app.globalData.userInfo || {}
    const openid = userInfo.openid || userInfo._openid

    if (openid) {
      return true
    }

    wx.showToast({ title: '请先登录', icon: 'none' })
    setTimeout(() => {
      wx.switchTab({ url: '/pages/profile/index/index' })
    }, 800)
    return false
  },

  createSandboxOrder() {
    if (this.data.orderLoading || !this.ensureLoggedIn()) {
      return
    }

    this.setData({
      orderLoading: true,
      errorMessage: '',
      outTradeNo: '',
      orderStatus: '沙箱订单创建中'
    })

    wx.cloud.callFunction({
      name: 'createTreatmentPayment',
      data: {
        body: this.data.productName
      },
      success: (res) => {
        const result = res.result || {}

        if (result.code === 0 && result.alreadyPaid && result.userInfo) {
          app.globalData.userInfo = result.userInfo
          wx.showToast({ title: '已开通治疗服务', icon: 'success' })
          setTimeout(() => {
            wx.switchTab({ url: this.getRedirectUrl() })
          }, 800)
          return
        }

        if (result.code === 0 && result.outTradeNo) {
          this.setData({
            productName: result.productName || this.data.productName,
            priceText: `￥${result.amountYuan || '15'}`,
            outTradeNo: result.outTradeNo,
            orderStatus: '沙箱订单待支付',
            orderLoading: false
          })
          return
        }

        this.setData({
          orderLoading: false,
          orderStatus: '创建失败',
          errorMessage: result.message || '创建沙箱订单失败'
        })
      },
      fail: (err) => {
        console.error('创建沙箱支付订单失败:', err)
        this.setData({
          orderLoading: false,
          orderStatus: '创建失败',
          errorMessage: '创建沙箱订单失败，请重试'
        })
      }
    })
  },

  onRetryCreate() {
    this.createSandboxOrder()
  },

  onPay() {
    if (this.data.paying || this.data.orderLoading) {
      return
    }

    if (!this.data.outTradeNo) {
      wx.showToast({ title: '请先创建沙箱订单', icon: 'none' })
      return
    }

    this.setData({ paying: true, orderStatus: '沙箱支付确认中' })
    wx.showLoading({ title: '支付中...' })

    wx.cloud.callFunction({
      name: 'queryTreatmentPayment',
      data: {
        outTradeNo: this.data.outTradeNo,
        sandboxConfirm: true
      },
      success: (res) => {
        wx.hideLoading()
        const result = res.result || {}

        if (result.code === 0 && result.paid && result.userInfo) {
          app.globalData.userInfo = result.userInfo
          this.setData({ paying: false, orderStatus: '支付成功' })
          wx.showToast({ title: '支付成功', icon: 'success' })
          setTimeout(() => {
            wx.switchTab({ url: this.getRedirectUrl() })
          }, 800)
          return
        }

        this.setData({
          paying: false,
          orderStatus: '支付失败',
          errorMessage: result.message || '沙箱支付失败，请重试'
        })
        wx.showToast({ title: result.message || '支付失败，请重试', icon: 'none' })
      },
      fail: (err) => {
        wx.hideLoading()
        console.error('沙箱支付确认失败:', err)
        this.setData({
          paying: false,
          orderStatus: '支付失败',
          errorMessage: '沙箱支付失败，请重试'
        })
        wx.showToast({ title: '支付失败，请重试', icon: 'none' })
      }
    })
  }
})

