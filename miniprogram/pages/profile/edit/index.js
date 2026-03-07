// pages/profile/edit/index.js
const app = getApp()

Page({
  data: {
    userInfo: null,
    genderVisible: false,
    genderOptions: [
      { label: '男', value: '男' },
      { label: '女', value: '女' },
      { label: '保密', value: '保密' }
    ]
  },

  onLoad() {
    if (app.globalData.userInfo) {
      this.setData({
        userInfo: { ...app.globalData.userInfo }
      })
    }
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

  onSelectBirthday() {
    // 实际项目中可以使用 t-date-time-picker，这里模拟选择
    wx.showToast({ title: '暂未实现日期选择', icon: 'none' });
  },

  onEditPhone() {
    wx.showToast({ title: '暂未实现手机号修改', icon: 'none' });
  },

  // 保存修改到云数据库
  async onSave() {
    const { userInfo } = this.data
    if (!userInfo.nickname) {
      return wx.showToast({ title: '昵称不能为空', icon: 'none' })
    }

    wx.showLoading({ title: '保存中...' })
    try {
      const db = wx.cloud.database()
      await db.collection('users').doc(userInfo._id).update({
        data: {
          nickname: userInfo.nickname,
          gender: userInfo.gender,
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
  }
});