// pages/assessment/frequency/index.js
const app = getApp();

Page({
  data: {
    currentFreq: 1000,
    minFreq: 125,
    maxFreq: 8000,
    step: 10,
    volume: 70,
    isPlaying: false,
    selectedFreq: null,
    isSaved: false,
    // 常见频率参考
    freqRanges: [
      { label: '低频', range: '125-500 Hz' },
      { label: '中频', range: '500-2000 Hz' },
      { label: '高频', range: '2000-8000 Hz' }
    ],
    // 频率刻度
    freqMarks: [125, 500, 1000, 2000, 4000, 8000]
  },

  onLoad() {
    // 页面加载
  },

  // 频率滑块变化
  onFreqChange(e) {
    const freq = parseInt(e.detail.value);
    this.setData({ currentFreq: freq });

    // 如果正在播放，切换频率
    if (this.data.isPlaying) {
      this.updateFrequency(freq);
    }
  },

  // 音量滑块变化
  onVolumeChange(e) {
    const volume = parseInt(e.detail.value);
    this.setData({ volume });

    // 实时调节音量
    if (this.data.isPlaying) {
      this.updateVolume(volume);
    }
  },

  // 播放/暂停
  onPlayToggle() {
    const isPlaying = !this.data.isPlaying;
    this.setData({ isPlaying });

    if (isPlaying) {
      this.startPlay();
    } else {
      this.stopPlay();
    }
  },

  // 开始播放
  startPlay() {
    wx.showLoading({ title: '播放中...', mask: true });
    console.log('播放频率:', this.data.currentFreq, 'Hz, 音量:', this.data.volume);
    // 实际项目中这里会调用音频播放API
    wx.hideLoading();
  },

  // 停止播放
  stopPlay() {
    console.log('停止播放');
    // 实际项目中这里会停止音频
  },

  // 更新频率
  updateFrequency(freq) {
    console.log('切换频率到:', freq, 'Hz');
    // 实际项目中这里会切换音频频率
  },

  // 更新音量
  updateVolume(volume) {
    console.log('调整音量到:', volume, '%');
    // 实际项目中这里会调整音量
  },

  // 保存结果
  onSave() {
    if (!this.data.selectedFreq) {
      // 先确认当前频率
      this.setData({ selectedFreq: this.data.currentFreq });
    }

    wx.showModal({
      title: '保存确认',
      content: `确定保存频率 ${this.data.currentFreq} Hz 吗？`,
      success: (res) => {
        if (res.confirm) {
          this.saveFrequency();
        }
      }
    });

  },

  // 保存频率到服务器
  saveFrequency() {
    const app = getApp();
    const userInfo = app.globalData.userInfo;

    if (!userInfo) {
      wx.showToast({ title: '请先登录', icon: 'none' });
      return;
    }

    wx.showLoading({ title: '保存中...' });

    // 调用云函数保存频率
    wx.cloud.callFunction({
      name: 'saveFrequency',
      data: {
        openid: userInfo.openid,
        frequency: this.data.currentFreq,
        volume: this.data.volume,
        testTime: new Date().getTime()
      },
      success: (res) => {
        wx.hideLoading();
        if (res.result && res.result.success) {
          this.setData({ isSaved: true });
          wx.showToast({ title: '保存成功', icon: 'success' });
          setTimeout(() => {
            wx.navigateTo({
              url: '/pages/treatment/mixer/index'
            });
          }, 700);
        } else {
          wx.showToast({ title: '保存失败', icon: 'none' });
        }
      },
      fail: (err) => {
        wx.hideLoading();
        console.error('保存频率失败:', err);
        wx.showToast({ title: '保存失败', icon: 'none' });
      }
    });
  },

  // 重新测试
  onRetest() {
    this.setData({
      currentFreq: 1000,
      selectedFreq: null,
      isSaved: false,
      isPlaying: false
    });
  },


  // 返回
  onBack() {
    wx.navigateBack();
  }
});
