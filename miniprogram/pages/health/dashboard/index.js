// pages/health/dashboard/index.js
Page({
  onGoHistory() {
    wx.navigateTo({
      url: '/pages/health/history/index',
    });
  },
  onGoTreatment() {
    wx.switchTab({
      url: '/pages/treatment/list/index',
    });
  }
});