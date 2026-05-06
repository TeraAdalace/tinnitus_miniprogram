// pages/profile/index/index.js
const app = getApp()

Page({
  data: {
    userInfo: null,
    loading: false,
    isLogin: false,
    defaultAvatar: 'https://mmbiz.qpic.cn/mmbiz/icTdbqWNOwNRna42FI242Lcia07jQodd2FJGIYQfG0LAJGFxM4FbnQP6yfMxBgJ0F3YRqJCJ1aPAK2dQagdusBZg/0'
  },

  onLoad() {
    this.checkLoginStatus()
  },

  onShow() {
    // 每次进入页面刷新用户信息（以防在编辑页修改了资料）
    if (app.globalData.userInfo && this.data.isLogin) {
      this.setData({
        userInfo: app.globalData.userInfo
      })
      
      // 检查是否有需要返回的页面
      const redirectPath = app.globalData.loginRedirectPath
      if (redirectPath) {
        // 清除返回路径
        app.globalData.loginRedirectPath = null
        
        // 延迟跳转
        setTimeout(() => {
          // 判断是否是 tabBar 页面
          const tabBarPages = [
            '/pages/health/dashboard/index',
            '/pages/treatment/list/index',
            '/pages/education/list/index',
            '/pages/profile/index/index'
          ]
          
          if (tabBarPages.includes(redirectPath)) {
            wx.switchTab({
              url: redirectPath,
              fail: () => {
                wx.switchTab({
                  url: '/pages/health/dashboard/index'
                })
              }
            })
          } else {
            wx.navigateTo({
              url: redirectPath,
              fail: () => {
                wx.redirectTo({
                  url: redirectPath,
                  fail: () => {
                    wx.switchTab({
                      url: '/pages/health/dashboard/index'
                    })
                  }
                })
              }
            })
          }
        }, 500)
      }
    }
  },

  // 检查登录状态
  checkLoginStatus() {
    if (app.globalData.userInfo) {
      this.setData({
        userInfo: app.globalData.userInfo,
        isLogin: true
      })
    }
  },

  // 微信登录
  async onWechatLogin() {
    wx.showLoading({ title: '登录中...' })
    this.setData({ loading: true })

    try {
      const res = await wx.cloud.callFunction({
        name: 'login'
      })
      
      if (res.result.code === 0) {
        const userInfo = res.result.data
        app.globalData.userInfo = userInfo
        this.setData({
          userInfo: userInfo,
          isLogin: true,
          loading: false
        })
        wx.showToast({
          title: '登录成功',
          icon: 'success'
        })
        
        // 检查是否有需要返回的页面
        const redirectPath = app.globalData.loginRedirectPath
        if (redirectPath) {
          // 清除返回路径
          app.globalData.loginRedirectPath = null
          
          // 延迟跳转,让登录成功提示显示
          setTimeout(() => {
            // 判断是否是 tabBar 页面
            const tabBarPages = [
              '/pages/health/dashboard/index',
              '/pages/treatment/list/index',
              '/pages/education/list/index',
              '/pages/profile/index/index'
            ]
            
            if (tabBarPages.includes(redirectPath)) {
              // 如果是 tabBar 页面,使用 switchTab
              wx.switchTab({
                url: redirectPath,
                fail: () => {
                  console.error('跳转失败,尝试使用 redirectTo')
                  wx.redirectTo({
                    url: redirectPath,
                    fail: () => {
                      wx.switchTab({
                        url: '/pages/health/dashboard/index'
                      })
                    }
                  })
                }
              })
            } else {
              // 如果不是 tabBar 页面,使用 navigateTo
              wx.navigateTo({
                url: redirectPath,
                fail: () => {
                  console.error('跳转失败,尝试使用 redirectTo')
                  wx.redirectTo({
                    url: redirectPath,
                    fail: () => {
                      // 如果都失败,跳转到主页
                      wx.switchTab({
                        url: '/pages/health/dashboard/index'
                      })
                    }
                  })
                }
              })
            }
          }, 800)
        }
      } else {
        throw new Error(res.result.message)
      }
    } catch (err) {
      console.error('[云函数] [login] 调用失败', err)
      wx.showToast({
        title: '登录失败，请重试',
        icon: 'none'
      })
      this.setData({ loading: false })
    } finally {
      wx.hideLoading()
    }
  },

  onEditProfile() {
    wx.navigateTo({
      url: '/pages/profile/edit/index',
    });
  },
  onGoTreatment() {
    wx.switchTab({
      url: '/pages/treatment/list/index',
    });
  },

  onGoHistory() {
    wx.navigateTo({
      url: '/pages/health/history/index',
    });
  },
  onGoBindPhone() {
    wx.navigateTo({
      url: '/pages/profile/edit/index?focus=phone',
    })
  },

  onGoAbout() {
    wx.navigateTo({
      url: '/pages/profile/about/index'
    })
  },

  onPayTreatment() {
    wx.showModal({
      title: '确认开通治疗服务',
      content: '将前往沙箱支付页面查看付费内容与金额，支付完成后即可使用治疗功能。',
      confirmText: '确认开通',
      success: ({ confirm }) => {
        if (!confirm) {
          return
        }

        wx.navigateTo({
          url: '/pages/payment/treatment/index?from=profile'
        })
      }
    })
  },

  // 头像加载失败处理
  onAvatarError() {
    console.log('头像加载失败，使用默认头像')
    this.setData({
      'userInfo.avatar': this.data.defaultAvatar
    })
  },

  // 查看头像
  onPreviewAvatar() {
    if (!this.data.userInfo || !this.data.userInfo.avatar) {
      wx.showToast({
        title: '暂无头像',
        icon: 'none'
      })
      return
    }

    wx.previewImage({
      urls: [this.data.userInfo.avatar],
      current: this.data.userInfo.avatar
    })
  }

  
});