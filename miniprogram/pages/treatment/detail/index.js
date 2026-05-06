// pages/treatment/detail/index.js
const app = getApp();

Page({
  ensureTreatmentAccess() {
    const userInfo = app.globalData.userInfo || {};
    const openid = userInfo.openid || userInfo._openid;

    if (!openid) {
      app.globalData.loginRedirectPath = '/pages/treatment/detail/index';
      wx.showToast({ title: '请先登录', icon: 'none' });
      setTimeout(() => {
        wx.switchTab({
          url: '/pages/profile/index/index'
        });
      }, 300);
      return false;
    }

    if (!userInfo.isPaid) {
      wx.showToast({ title: '请先开通治疗服务', icon: 'none' });
      setTimeout(() => {
        wx.switchTab({
          url: '/pages/treatment/list/index'
        });
      }, 300);
      return false;
    }

    return true;
  },

  onStart() {
    if (!this.ensureTreatmentAccess()) {
      return;
    }

    wx.navigateTo({
      url: '/pages/treatment/player/index',
    });
  }
});