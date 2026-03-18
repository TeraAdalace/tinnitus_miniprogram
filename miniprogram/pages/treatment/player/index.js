// pages/treatment/player/index.js
const app = getApp();

Page({
  data: {
    isPlaying: false,
    volume: 50,
    timerMinutes: 0,
    remainingTime: 0,
    timerOptions: [
      { label: '不开启', value: 0 },
      { label: '15 分钟', value: 15 },
      { label: '30 分钟', value: 30 },
      { label: '1 小时', value: 60 },
      { label: '2 小时', value: 120 }
    ],
    // 当前播放的声音信息
    currentSound: {
      name: '窄带噪音',
      frequency: 4000,
      type: 'narrow'
    },
    // 治疗配置
    treatmentConfig: null,
    // 播放时长
    playDuration: 0,
    timerInterval: null,
    // 标记是否要返回
    shouldNavigateBack: false
  },

  onLoad(options) {
    // 获取从混音器传来的配置
    const config = app.globalData.treatmentConfig;
    if (config && config.sounds && config.sounds.length > 0) {
      const firstSound = config.sounds[0];
      this.setData({
        treatmentConfig: config,
        currentSound: {
          name: firstSound.name,
          frequency: firstSound.frequency || firstSound.carrierFreq || 1000,
          type: firstSound.id
        },
        volume: config.totalVolume || 70
      });
    }
  },

  onShow() {
    // 页面显示时恢复状态
    if (this.data.isPlaying && !this.data.timerInterval) {
      this.startTimer();
    }
  },

  onUnload() {
    // 页面卸载时清理定时器
    this.clearTimer();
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
    console.log('开始播放治疗音频');
    wx.showLoading({ title: '加载中...', mask: true });

    // 设置倒计时
    if (this.data.timerMinutes > 0) {
      this.setData({
        remainingTime: this.data.timerMinutes * 60
      });
      this.startTimer();
    }

    // 模拟加载完成
    setTimeout(() => {
      wx.hideLoading();
    }, 500);
  },

  // 停止播放
  stopPlay() {
    console.log('停止播放');
    this.clearTimer();
    this.savePlayRecord();
  },

  // 开始倒计时
  startTimer() {
    if (this.data.timerInterval) return;

    const interval = setInterval(() => {
      let remaining = this.data.remainingTime;
      if (remaining > 0) {
        remaining--;
        this.setData({ remainingTime: remaining });
      } else {
        // 倒计时结束
        this.onPlayToggle();
        wx.showToast({ title: '治疗完成', icon: 'success' });
      }
    }, 1000);

    this.setData({ timerInterval: interval });
  },

  // 清理定时器
  clearTimer() {
    if (this.data.timerInterval) {
      clearInterval(this.data.timerInterval);
      this.setData({ timerInterval: null });
    }
  },

  // 音量变化
  onVolumeChange(e) {
    const volume = parseInt(e.detail.value);
    this.setData({ volume });
    console.log('调整音量:', volume);
  },

  // 定时选择
  onTimerSelect(e) {
    const index = parseInt(e.currentTarget.dataset.index);
    const minutes = this.data.timerOptions[index].value;

    if (this.data.isPlaying && minutes > 0) {
      // 正在播放时设置定时
      this.setData({
        timerMinutes: minutes,
        remainingTime: minutes * 60
      });
      wx.showToast({ title: `已设置 ${minutes} 分钟后停止`, icon: 'none' });
    } else {
      this.setData({ timerMinutes: minutes });
    }
  },

  // 显示定时选项
  showTimerPicker() {
    const items = this.data.timerOptions.map(opt => opt.label);
    wx.showActionSheet({
      itemList: items,
      success: (res) => {
        this.onTimerSelect({ currentTarget: { dataset: { index: res.tapIndex } } });
      }
    });
  },

  // 保存播放记录
  savePlayRecord() {
    const app = getApp();
    const userInfo = app.globalData.userInfo;

    if (!userInfo || !userInfo.openid) {
      return;
    }

    const config = this.data.treatmentConfig;
    if (!config) return;

    wx.cloud.callFunction({
      name: 'savePlayRecord',
      data: {
        openid: userInfo.openid,
        playDuration: this.data.playDuration,
        config: config,
        playTime: new Date().getTime()
      },
      success: (res) => {
        console.log('播放记录保存成功', res);
      },
      fail: (err) => {
        console.error('播放记录保存失败', err);
      }
    });
  },

  // 返回确认
  onBack() {
    if (this.data.isPlaying) {
      wx.showModal({
        title: '提示',
        content: '治疗正在播放中，确定要退出吗？',
        success: (res) => {
          if (res.confirm) {
            this.stopPlay();
            wx.navigateBack();
          }
        }
      });
    } else {
      wx.navigateBack();
    }
  },

  // 页面卸载时停止播放
  onUnload() {
    if (this.data.isPlaying) {
      this.stopPlay();
    }
    this.clearTimer();
  },

  // 格式化时间显示
  formatTime(seconds) {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
});
