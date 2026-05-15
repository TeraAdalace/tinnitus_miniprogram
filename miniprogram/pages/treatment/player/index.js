// pages/treatment/player/index.js
const app = getApp();
const {
  normalizeTreatmentConfig,
  hasPlayableSounds,
  getAllSounds,
  StereoMixerEngine
} = require('../../../utils/stereoMixer');

Page({
  data: {
    isPlaying: false,
    leftVolume: 50,
    rightVolume: 50,
    timerMinutes: 0,
    remainingTime: 0,
    timerOptions: [
      { label: '不开启', value: 0 },
      { label: '15 分钟', value: 15 },
      { label: '30 分钟', value: 30 },
      { label: '1 小时', value: 60 },
      { label: '2 小时', value: 120 }
    ],
    currentSound: {
      name: '双耳治疗音',
      frequency: 1000,
      type: 'mix',
      leftDesc: '左声道静音',
      rightDesc: '右声道静音'
    },
    treatmentConfig: null,
    playDuration: 0,
    sessionTimeText: '00:00:00',
    remainingTimeText: '00:00',
    totalPlayDuration: 0,
    isLoggedIn: false
  },

  onLoad() {
    this._stereoEngine = new StereoMixerEngine();
    this._isStarting = false;
    this._timerInterval = null;
    this._playStartAt = 0;
    this._playBaseDuration = 0;

    if (!this.ensureTreatmentAccess()) {
      return;
    }
    this.initFromGlobalConfig();
    this.checkLoginAndLoadTreatmentTime();
  },

  ensureTreatmentAccess() {
    const userInfo = app.globalData.userInfo || {};
    const openid = userInfo.openid || userInfo._openid;

    if (!openid) {
      app.globalData.loginRedirectPath = '/pages/treatment/player/index';
      wx.showToast({ title: '请先登录', icon: 'none' });
      setTimeout(() => wx.switchTab({ url: '/pages/profile/index/index' }), 300);
      return false;
    }
    if (!userInfo.isPaid) {
      wx.showToast({ title: '请先开通治疗服务', icon: 'none' });
      setTimeout(() => wx.switchTab({ url: '/pages/treatment/list/index' }), 300);
      return false;
    }
    return true;
  },

  onHide() {
    if (this.data.isPlaying) {
      this.stopPlay();
    }
  },

  onUnload() {
    if (this.data.isPlaying) {
      this.stopPlay();
    }
    this.clearTimer();
    if (this._stereoEngine) {
      this._stereoEngine.destroy();
    }
  },

  initFromGlobalConfig() {
    const config = normalizeTreatmentConfig(app.globalData.treatmentConfig);
    if (!hasPlayableSounds(config)) {
      wx.showToast({ title: '未找到可播放配置', icon: 'none' });
      return;
    }

    const sounds = getAllSounds(config);
    const firstSound = sounds[0] || {};
    const displayName = app.globalData.soundName || this.buildDisplayName(config);

    this.setData({
      treatmentConfig: config,
      leftVolume: config.channels.left.totalVolume || 0,
      rightVolume: config.channels.right.totalVolume || 0,
      timerMinutes: config.timer || 0,
      currentSound: {
        name: displayName,
        frequency: firstSound.frequency || firstSound.carrierFreq || 1000,
        type: firstSound.id || 'mix',
        leftDesc: this.getChannelDesc(config.channels.left, '左'),
        rightDesc: this.getChannelDesc(config.channels.right, '右')
      }
    });
  },

  buildDisplayName(config) {
    const leftCount = config.channels.left.sounds.length;
    const rightCount = config.channels.right.sounds.length;
    if (leftCount && rightCount) {
      return `双耳定制音 (${leftCount}+${rightCount}项)`;
    }
    if (leftCount) {
      return `左耳定制音 (${leftCount}项)`;
    }
    return `右耳定制音 (${rightCount}项)`;
  },

  getChannelDesc(channelConfig, label) {
    const count = channelConfig && channelConfig.sounds ? channelConfig.sounds.length : 0;
    return count ? `${label}声道 ${count} 项声音` : `${label}声道静音`;
  },

  onPlayToggle() {
    if (this.data.isPlaying) {
      this.stopPlay();
      return;
    }
    this.startPlay();
  },

  async startPlay() {
    if (this._isStarting) {
      return;
    }
    const config = this.getPlaybackConfig();
    if (!hasPlayableSounds(config)) {
      wx.showToast({ title: '请先选择定制音声', icon: 'none' });
      return;
    }

    this._isStarting = true;
    try {
      const ok = await this._stereoEngine.start(config.channels);
      if (!ok) {
        return;
      }

      const basePlayDuration = Math.max(0, Number(this.data.playDuration) || 0);
      this._playBaseDuration = basePlayDuration;
      this._playStartAt = Date.now();

      const nextData = { isPlaying: true, sessionTimeText: this.formatClock(basePlayDuration) };
      if (this.data.timerMinutes > 0) {
        const cachedRemaining = Number(this.data.remainingTime) || 0;
        const nextRemainingTime = cachedRemaining > 0 ? cachedRemaining : this.data.timerMinutes * 60;
        nextData.remainingTime = nextRemainingTime;
        nextData.remainingTimeText = this.formatTime(nextRemainingTime);
      } else {
        nextData.remainingTime = 0;
        nextData.remainingTimeText = '00:00';
      }
      this.setData(nextData);
      this.startTimer();
    } catch (error) {
      console.error('开始播放失败:', error);
      this._stereoEngine.stopAllSoundNodes();
      this.setData({ isPlaying: false });
      wx.showToast({ title: '播放失败，请重试', icon: 'none' });
    } finally {
      this._isStarting = false;
    }
  },

  getPlaybackConfig() {
    const config = normalizeTreatmentConfig(this.data.treatmentConfig);
    config.channels.left.totalVolume = this.data.leftVolume;
    config.channels.right.totalVolume = this.data.rightVolume;
    config.channelVolumes.left = this.data.leftVolume;
    config.channelVolumes.right = this.data.rightVolume;
    config.totalVolume = Math.max(this.data.leftVolume, this.data.rightVolume);
    return config;
  },

  stopPlay(options = {}) {
    const { isTimerEnd = false } = options;
    this._stereoEngine.stopAllSoundNodes();
    this.clearTimer();

    const segmentDuration = this._playStartAt ? Math.max(1, Math.floor((Date.now() - this._playStartAt) / 1000)) : 0;
    const totalDuration = this._playBaseDuration + segmentDuration;
    this._playStartAt = 0;
    this._playBaseDuration = totalDuration;

    const nextData = { isPlaying: false, playDuration: totalDuration, sessionTimeText: this.formatClock(totalDuration) };
    if (this.data.timerMinutes > 0) {
      const remainingTime = isTimerEnd ? 0 : Math.max(0, Number(this.data.remainingTime) || 0);
      nextData.remainingTime = remainingTime;
      nextData.remainingTimeText = this.formatTime(remainingTime);
    } else {
      nextData.remainingTime = 0;
      nextData.remainingTimeText = '00:00';
    }
    this.setData(nextData);

    if (segmentDuration > 0) {
      this.uploadTreatmentDuration(segmentDuration);
    }
  },

  startTimer() {
    this.clearTimer();
    if (!this.data.isPlaying) {
      return;
    }

    this._timerInterval = setInterval(() => {
      if (!this.data.isPlaying) {
        return;
      }
      const nextData = {};
      if (this._playStartAt) {
        const elapsedDuration = Math.max(0, Math.floor((Date.now() - this._playStartAt) / 1000));
        const nextPlayDuration = this._playBaseDuration + elapsedDuration;
        nextData.playDuration = nextPlayDuration;
        nextData.sessionTimeText = this.formatClock(nextPlayDuration);
      }
      if (this.data.timerMinutes > 0) {
        const remaining = this.data.remainingTime;
        if (remaining > 1) {
          const nextRemainingTime = remaining - 1;
          nextData.remainingTime = nextRemainingTime;
          nextData.remainingTimeText = this.formatTime(nextRemainingTime);
          this.setData(nextData);
          return;
        }
        if (Object.keys(nextData).length > 0) {
          this.setData(nextData);
        }
        this.stopPlay({ isTimerEnd: true });
        wx.showToast({ title: '治疗完成', icon: 'success' });
        return;
      }
      if (Object.keys(nextData).length > 0) {
        this.setData(nextData);
      }
    }, 1000);
  },

  clearTimer() {
    if (this._timerInterval) {
      clearInterval(this._timerInterval);
      this._timerInterval = null;
    }
  },

  onVolumeChange(e) {
    const channel = e.currentTarget.dataset.channel;
    const volume = parseInt(e.detail.value, 10);
    if (channel === 'right') {
      this.setData({ rightVolume: volume });
      this._stereoEngine.setChannelVolume('right', volume);
      return;
    }
    this.setData({ leftVolume: volume });
    this._stereoEngine.setChannelVolume('left', volume);
  },

  onTimerSelect(e) {
    const index = parseInt(e.currentTarget.dataset.index, 10);
    const minutes = this.data.timerOptions[index].value;
    const remainingTime = this.data.isPlaying && minutes > 0 ? minutes * 60 : 0;
    this.setData({ timerMinutes: minutes, remainingTime, remainingTimeText: this.formatTime(remainingTime) });
    if (this.data.isPlaying) {
      this.startTimer();
    }
  },

  showTimerPicker() {
    const items = this.data.timerOptions.map(opt => opt.label);
    wx.showActionSheet({
      itemList: items,
      success: (res) => this.onTimerSelect({ currentTarget: { dataset: { index: res.tapIndex } } })
    });
  },

  checkLoginAndLoadTreatmentTime() {
    const userInfo = app.globalData.userInfo || {};
    const openid = userInfo.openid || userInfo._openid;
    const isLoggedIn = !!openid;
    this.setData({ isLoggedIn });
    if (isLoggedIn) {
      this.loadCumulativeTreatmentTime();
    }
  },

  loadCumulativeTreatmentTime() {
    wx.cloud.callFunction({
      name: 'updateTreatmentDuration',
      data: { action: 'get' },
      success: (res) => {
        const total = (res.result && res.result.data && res.result.data.totalDuration) || 0;
        this.setData({ totalPlayDuration: total });
      },
      fail: (err) => console.error('读取累计治疗时长失败', err)
    });
  },

  uploadTreatmentDuration(duration) {
    if (!this.data.isLoggedIn || !duration) {
      return;
    }
    wx.cloud.callFunction({
      name: 'updateTreatmentDuration',
      data: { action: 'add', duration },
      success: (res) => {
        const total = (res.result && res.result.data && res.result.data.totalDuration) || this.data.totalPlayDuration;
        this.setData({ totalPlayDuration: total });
      },
      fail: (err) => console.error('累计治疗时长更新失败', err)
    });
  },

  onShowRecord() {
    if (!this.data.isLoggedIn) {
      wx.showToast({ title: '请先登录后查看记录', icon: 'none' });
      return;
    }
    wx.showModal({
      title: '治疗时间记录',
      content: `累计播放时长：${this.formatDuration(this.data.totalPlayDuration)}\n本次播放时长：${this.formatDuration(this.data.playDuration)}`,
      showCancel: false
    });
  },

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
      return;
    }
    wx.navigateBack();
  },

  formatTime(seconds) {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  },

  formatClock(seconds) {
    const totalSeconds = Math.max(0, Number(seconds) || 0);
    const hours = Math.floor(totalSeconds / 3600);
    const mins = Math.floor((totalSeconds % 3600) / 60);
    const secs = totalSeconds % 60;
    return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  },

  formatDuration(seconds) {
    const totalSeconds = Math.max(0, Number(seconds) || 0);
    const hours = Math.floor(totalSeconds / 3600);
    const mins = Math.floor((totalSeconds % 3600) / 60);
    const secs = totalSeconds % 60;
    if (hours > 0) {
      return `${hours}小时${mins}分${secs}秒`;
    }
    if (mins > 0) {
      return `${mins}分${secs}秒`;
    }
    return `${secs}秒`;
  }
});
