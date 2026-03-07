// pages/assessment/thi/index.js
Page({
  onPrev() {
    wx.navigateBack();
  },
  onSubmit() {
    wx.navigateTo({
      url: '/pages/assessment/report/index',
    });
  }
});