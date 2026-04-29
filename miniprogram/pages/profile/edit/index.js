// pages/profile/edit/index.js
const app = getApp()

Page({
  data: {
    userInfo: null,
    today: '',
    genderVisible: false,
    genderOptions: [


      { label: '男', value: '男' },
      { label: '女', value: '女' },
      { label: '保密', value: '保密' }
    ]
  },

  onLoad() {
    const now = new Date()
    const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`

    const baseUserInfo = {
      nickname: '',
      avatar: '',
      gender: '保密',
      birthday: '',
      phone: ''
    }

    this.setData({
      userInfo: {
        ...baseUserInfo,
        ...(app.globalData.userInfo || {})
      },
      today
    })
  },

  // 修改昵称
  onNicknameInput(e) {
    this.setData({
      'userInfo.nickname': e.detail.value
    })
  },

  onSelectGender() {
    this.setData({ genderVisible: true });
  },

  onPickerConfirm(e) {
    const { value } = e.detail;
    this.setData({
      'userInfo.gender': value[0],
      genderVisible: false
    });
  },

  onPickerCancel() {
    this.setData({ genderVisible: false });
  },

  onBirthdayChange(e) {
    const value = e.detail && e.detail.value
    if (!value) return

    this.setData({
      'userInfo.birthday': value
    })
  },

  onPhoneInput(e) {
    const phone = (e.detail && e.detail.value ? e.detail.value : '').replace(/\D/g, '').slice(0, 11)
    this.setData({
      'userInfo.phone': phone
    })
  },

  // 保存修改到云数据库
  async onSave() {
    const { userInfo } = this.data
    if (!userInfo.nickname) {
      return wx.showToast({ title: '昵称不能为空', icon: 'none' })
    }
    if (userInfo.phone && !/^1\d{10}$/.test(userInfo.phone)) {
      return wx.showToast({ title: '手机号格式不正确', icon: 'none' })
    }
    if (!userInfo._id) {
      return wx.showToast({ title: '用户信息异常，请重新登录', icon: 'none' })
    }

    wx.showLoading({ title: '保存中...' })
    try {
      const db = wx.cloud.database()
      await db.collection('users').doc(userInfo._id).update({
        data: {
          nickname: userInfo.nickname,
          gender: userInfo.gender || '保密',
          birthday: userInfo.birthday || '',
          phone: userInfo.phone || '',
          updateTime: db.serverDate()
        }
      })

      // 更新全局数据
      app.globalData.userInfo = userInfo
      
      wx.showToast({ title: '保存成功', icon: 'success' })
      setTimeout(() => {
        wx.navigateBack()
      }, 1500)
    } catch (err) {
      console.error('[数据库] [更新] 失败', err)
      wx.showToast({ title: '保存失败', icon: 'none' })
    } finally {
      wx.hideLoading()
    }
  },
  // 修改头像
  onChangeAvatar() {
    const that = this

    wx.chooseMedia({
      count: 1,
      mediaType: ['image'],
      sourceType: ['album', 'camera'],
      success(res) {
        const tempFilePath = res.tempFiles[0].tempFilePath

        wx.showLoading({ title: '上传中...' })

        // 上传图片到云存储
        const cloudPath = `avatar/${Date.now()}_${Math.random().toString(36).substr(2)}.jpg`

        wx.cloud.uploadFile({
          cloudPath: cloudPath,
          filePath: tempFilePath,
          success: uploadRes => {
            const fileID = uploadRes.fileID

            // 更新用户信息到数据库
            wx.cloud.callFunction({
              name: 'updateUserProfile',
              data: {
                avatar: fileID
              }
            }).then(updateRes => {
              if (updateRes.result.code === 0) {
                // 更新本地数据和全局数据
                const updatedUserInfo = {
                  ...that.data.userInfo,
                  avatar: fileID
                }
                app.globalData.userInfo = updatedUserInfo
                that.setData({
                  userInfo: updatedUserInfo
                })
                wx.showToast({
                  title: '头像修改成功',
                  icon: 'success'
                })
              } else {
                throw new Error(updateRes.result.message)
              }
            }).catch(err => {
              console.error('[云函数] [updateUserProfile] 调用失败', err)
              wx.showToast({
                title: '头像保存失败',
                icon: 'none'
              })
            })
          },
          fail(err) {
            console.error('[云存储] 上传失败', err)
            wx.showToast({
              title: '头像上传失败',
              icon: 'none'
            })
          },
          complete() {
            wx.hideLoading()
          }
        })
      },
      fail(err) {
        console.error('[选择图片] 失败', err)
        wx.showToast({
          title: '选择图片失败',
          icon: 'none'
        })
      }
    })
  }
});