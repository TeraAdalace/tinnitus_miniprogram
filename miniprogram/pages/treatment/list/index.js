// pages/treatment/list/index.js
Page({
  data: {
    currentTab: '0'
  },
  onTabsChange(e) {
    this.setData({ currentTab: e.detail.value });
  },
  onGoDetail() {
    wx.navigateTo({
      url: '/pages/treatment/detail/index',
    });
  },
  onStartTreatment() {
    wx.navigateTo({
      url: '/pages/treatment/player/index',
    });
  }
});