// pages/assessment/vas/index.js
Page({
  data: {
    vasValue: 5,
    duration: '2',
    frequency: '2'
  },
  onVasChange(e) {
    this.setData({ vasValue: e.detail.value });
  },
  onDurationChange(e) {
    this.setData({ duration: e.detail.value });
  },
  onFrequencyChange(e) {
    this.setData({ frequency: e.detail.value });
  },
  onNext() {
    wx.navigateTo({
      url: '/pages/assessment/thi/index',
    });
  }
});