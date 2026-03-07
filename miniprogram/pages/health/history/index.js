// pages/health/history/index.js
Page({
  data: {
    currentTab: '0'
  },
  onTabsChange(e) {
    this.setData({ currentTab: e.detail.value });
  }
});