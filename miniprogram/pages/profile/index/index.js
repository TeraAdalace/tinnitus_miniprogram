// pages/profile/index/index.js
const app = getApp()

Page({
  data: {
    userInfo: null,
    loading: true
  },

  onLoad() {
    this.checkLogin()
  },

  onShow() {
    // 每次进入页面刷新用户信息（以防在编辑页修改了资料）
    if (app.globalData.userInfo) {
      this.setData({
        userInfo: app.globalData.userInfo
      })
    }
  },

  // 检查登录状态并自动登录/注册
  async checkLogin() {
    wx.showLoading({ title: '加载中...' })
    try {
      const res = await wx.cloud.callFunction({
        name: 'login'
      })
      
      if (res.result.code === 0) {
        const userInfo = res.result.data
        app.globalData.userInfo = userInfo
        this.setData({
          userInfo: userInfo,
          loading: false
        })
      } else {
        throw new Error(res.result.message)
      }
    } catch (err) {
      console.error('[云函数] [login] 调用失败', err)
      wx.showToast({
        title: '登录失败，请重试',
        icon: 'none'
      })
    } finally {
      wx.hideLoading()
      this.setData({ loading: false })
    }
  },

  onEditProfile() {
    wx.navigateTo({
      url: '/pages/profile/edit/index'
    });
  }
});