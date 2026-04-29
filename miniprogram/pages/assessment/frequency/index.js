// pages/assessment/frequency/index.js
const app = getApp();

Page({
  data: {
    currentFreq: 1000,
    minFreq: 80,
    maxFreq: 8000,
    step: 10,
    volume: 10,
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
    freqMarks: [80, 500, 1000, 2000, 4000, 8000]
  },

  onLoad() {
    this._audioContext = null;
    this._gainNode = null;
    this._oscillator = null;
    this._audioInitErrorShown = false;
    this._isStarting = false;
  },

  onHide() {
    this.stopPlay();
  },

  onUnload() {
    this.stopPlay();
    this.destroyAudioEngine();
  },

  // 频率滑块变化
  onFreqChange(e) {
    const freq = parseInt(e.detail.value, 10);
    this.setData({ currentFreq: freq });

    // 如果正在播放，切换频率
    if (this.data.isPlaying) {
      this.updateFrequency(freq);
    }
  },

  // 音量滑块变化
  onVolumeChange(e) {
    const volume = parseInt(e.detail.value, 10);
    this.setData({ volume });

    // 实时调节音量
    if (this.data.isPlaying) {
      this.updateVolume(volume);
    }
  },

  // 播放/暂停
  onPlayToggle() {
    if (this.data.isPlaying) {
      this.stopPlay();
      return;
    }
    this.startPlay();
  },

  // 初始化音频引擎
  initAudioEngine() {
    if (this._audioContext && this._gainNode) {
      return true;
    }

    try {
      if (typeof wx.createWebAudioContext === 'function') {
        this._audioContext = wx.createWebAudioContext();
      } else if (typeof WebAudioContext !== 'undefined') {
        this._audioContext = new WebAudioContext();
      } else if (typeof AudioContext !== 'undefined') {
        this._audioContext = new AudioContext();
      }

      if (!this._audioContext) {
        throw new Error('当前基础库不支持 Web Audio');
      }

      this._gainNode = this._audioContext.createGain();
      this._gainNode.gain.value = this.volumeToGain(this.data.volume);
      this._gainNode.connect(this._audioContext.destination);

      return true;
    } catch (error) {
      console.error('初始化音频引擎失败:', error);
      if (!this._audioInitErrorShown) {
        this._audioInitErrorShown = true;
        wx.showToast({ title: '当前设备不支持该音频能力', icon: 'none' });
      }
      return false;
    }
  },

  // 开始播放
  async startPlay() {
    if (this._isStarting) {
      return;
    }

    this._isStarting = true;
    wx.showLoading({ title: '播放中...', mask: true });

    try {
      if (!this.initAudioEngine()) {
        this.setData({ isPlaying: false });
        return;
      }

      await this.resumeAudioContext();

      this.destroyOscillator();

      this._oscillator = this._audioContext.createOscillator();
      this._oscillator.type = 'sine';

      const now = this._audioContext.currentTime || 0;
      this._oscillator.frequency.setValueAtTime(this.data.currentFreq, now);
      this._gainNode.gain.setValueAtTime(this.volumeToGain(this.data.volume), now);

      this._oscillator.connect(this._gainNode);
      this._oscillator.start();
      this.setData({ isPlaying: true });

      console.log('播放频率:', this.data.currentFreq, 'Hz, 音量:', this.data.volume);
    } catch (error) {
      console.error('播放失败:', error);
      this.setData({ isPlaying: false });
      wx.showToast({ title: '播放失败，请重试', icon: 'none' });
      this.destroyOscillator();
    } finally {
      this._isStarting = false;
      wx.hideLoading();
    }
  },

  // 恢复音频上下文（避免 Promise 卡死）
  async resumeAudioContext() {
    if (!this._audioContext || typeof this._audioContext.resume !== 'function') {
      return;
    }

    const resumeResult = this._audioContext.resume();
    if (!resumeResult || typeof resumeResult.then !== 'function') {
      return;
    }

    const timeoutPromise = new Promise((resolve) => {
      setTimeout(resolve, 800);
    });

    await Promise.race([
      resumeResult.catch(() => null),
      timeoutPromise
    ]);
  },

  // 停止播放
  stopPlay() {
    if (!this._audioContext || !this._gainNode) {
      this.setData({ isPlaying: false });
      return;
    }

    try {
      const now = this._audioContext.currentTime || 0;
      const currentGain = this._gainNode.gain.value;
      this._gainNode.gain.setValueAtTime(currentGain, now);
      this._gainNode.gain.linearRampToValueAtTime(0, now + 0.03);

      if (this._oscillator) {
        this._oscillator.stop(now + 0.03);
      }
    } catch (error) {
      console.error('停止播放失败:', error);
    } finally {
      this.destroyOscillator();
      this.setData({ isPlaying: false });
      this._isStarting = false;
      wx.hideLoading();
      console.log('停止播放');
    }
  },

  // 更新频率
  updateFrequency(freq) {
    if (!this._oscillator || !this._audioContext) {
      return;
    }

    const now = this._audioContext.currentTime || 0;
    if (typeof this._oscillator.frequency.setTargetAtTime === 'function') {
      this._oscillator.frequency.setTargetAtTime(freq, now, 0.01);
    } else {
      this._oscillator.frequency.setValueAtTime(freq, now);
    }

    console.log('切换频率到:', freq, 'Hz');
  },

  // 更新音量
  updateVolume(volume) {
    if (!this._gainNode || !this._audioContext) {
      return;
    }

    const gain = this.volumeToGain(volume);
    const now = this._audioContext.currentTime || 0;

    if (typeof this._gainNode.gain.setTargetAtTime === 'function') {
      this._gainNode.gain.setTargetAtTime(gain, now, 0.01);
    } else {
      this._gainNode.gain.setValueAtTime(gain, now);
    }

    console.log('调整音量到:', volume, '%');
  },

  // 销毁振荡器
  destroyOscillator() {
    if (!this._oscillator) {
      return;
    }

    try {
      this._oscillator.disconnect();
    } catch (error) {
      console.warn('振荡器断开失败:', error);
    }

    this._oscillator = null;
  },

  // 销毁音频引擎
  destroyAudioEngine() {
    this.destroyOscillator();

    if (this._gainNode) {
      try {
        this._gainNode.disconnect();
      } catch (error) {
        console.warn('音量节点断开失败:', error);
      }
      this._gainNode = null;
    }

    if (this._audioContext && typeof this._audioContext.close === 'function') {
      try {
        this._audioContext.close();
      } catch (error) {
        console.warn('音频上下文关闭失败:', error);
      }
    }

    this._audioContext = null;
  },

  // 线性音量转增益（降低高音量突兀感）
  volumeToGain(volume) {
    const normalized = Math.min(Math.max(volume / 100, 0), 1);
    return normalized * normalized;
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
    this.stopPlay();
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
