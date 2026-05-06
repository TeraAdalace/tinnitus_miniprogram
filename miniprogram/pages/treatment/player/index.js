// pages/treatment/player/index.js
const app = getApp();
const NATURE_SOUND_FILES = {
  stream: {
    fileID: 'cloud://wechatapp-0gkjvh9574d5f16c.7765-wechatapp-0gkjvh9574d5f16c-1407893130/sounds/小溪流.m4a'
  },
  sea: {
    fileID: 'cloud://wechatapp-0gkjvh9574d5f16c.7765-wechatapp-0gkjvh9574d5f16c-1407893130/sounds/自然海浪声.m4a'
  },
  bugs: {
    fileID: 'cloud://wechatapp-0gkjvh9574d5f16c.7765-wechatapp-0gkjvh9574d5f16c-1407893130/sounds/虫鸣.m4a'
  },
  rain: {
    fileID: 'cloud://wechatapp-0gkjvh9574d5f16c.7765-wechatapp-0gkjvh9574d5f16c-1407893130/sounds/雨声.m4a'
  },
  wind: {
    fileID: 'cloud://wechatapp-0gkjvh9574d5f16c.7765-wechatapp-0gkjvh9574d5f16c-1407893130/sounds/风声.m4a'
  }
};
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
    currentSound: {
      name: '混合治疗音',
      frequency: 1000,
      type: 'mix'
    },
    treatmentConfig: null,
    playDuration: 0,
    sessionTimeText: '00:00:00',
    remainingTimeText: '00:00',
    totalPlayDuration: 0,
    isLoggedIn: false
  },

  onLoad() {
    this._audioContext = null;
    this._masterGain = null;
    this._soundNodes = {};
    this._isStarting = false;
    this._audioInitErrorShown = false;
    this._timerInterval = null;
    this._playStartAt = 0;
    this._playBaseDuration = 0;
    this._natureUrlCache = {};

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
    this.destroyAudioEngine();
  },

  initFromGlobalConfig() {
    const config = app.globalData.treatmentConfig;
    if (!config || !Array.isArray(config.sounds) || config.sounds.length === 0) {
      wx.showToast({ title: '未找到可播放配置', icon: 'none' });
      return;
    }

    const firstSound = config.sounds[0];
    const displayName = app.globalData.soundName || (config.sounds.length > 1 ? `混合音 (${config.sounds.length}种)` : firstSound.name);

    this.setData({
      treatmentConfig: config,
      volume: config.totalVolume || 70,
      timerMinutes: config.timer || 0,
      currentSound: {
        name: displayName,
        frequency: firstSound.frequency || firstSound.carrierFreq || 1000,
        type: firstSound.id
      }
    });
  },

  // 播放/暂停
  onPlayToggle() {
    if (this.data.isPlaying) {
      this.stopPlay();
      return;
    }
    this.startPlay();
  },

  // 开始播放
  async startPlay() {
    if (this._isStarting) {
      return;
    }

    const config = this.data.treatmentConfig;
    if (!config || !Array.isArray(config.sounds) || config.sounds.length === 0) {
      wx.showToast({ title: '请先选择定制音声', icon: 'none' });
      return;
    }

    this._isStarting = true;

    try {
      if (!this.initAudioEngine()) {
        return;
      }

      await this.resumeAudioContext();
      this.rebuildMixNodes(config.sounds);

      const basePlayDuration = Math.max(0, Number(this.data.playDuration) || 0);
      this._playBaseDuration = basePlayDuration;
      this._playStartAt = Date.now();

      const nextData = {
        isPlaying: true,
        sessionTimeText: this.formatClock(basePlayDuration)
      };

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

      console.log('开始播放治疗音频', config);
    } catch (error) {
      console.error('开始播放失败:', error);
      this.stopAllSoundNodes();
      this.setData({ isPlaying: false });
      wx.showToast({ title: '播放失败，请重试', icon: 'none' });
    } finally {
      this._isStarting = false;
    }
  },

  // 停止播放
  stopPlay(options = {}) {
    const { isTimerEnd = false } = options;

    this.stopAllSoundNodes();
    this.clearTimer();

    const segmentDuration = this._playStartAt ? Math.max(1, Math.floor((Date.now() - this._playStartAt) / 1000)) : 0;
    const totalDuration = this._playBaseDuration + segmentDuration;
    this._playStartAt = 0;
    this._playBaseDuration = totalDuration;

    const nextData = {
      isPlaying: false,
      playDuration: totalDuration,
      sessionTimeText: this.formatClock(totalDuration)
    };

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

    console.log('停止播放');
  },

  // 初始化音频引擎
  initAudioEngine() {
    if (this._audioContext && this._masterGain) {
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

      this._masterGain = this._audioContext.createGain();
      this._masterGain.gain.value = this.volumeToGain(this.data.volume);
      this._masterGain.connect(this._audioContext.destination);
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

  async resumeAudioContext() {
    if (!this._audioContext || typeof this._audioContext.resume !== 'function') {
      return;
    }

    const resumeResult = this._audioContext.resume();
    if (!resumeResult || typeof resumeResult.then !== 'function') {
      return;
    }

    await Promise.race([
      resumeResult.catch(() => null),
      new Promise(resolve => setTimeout(resolve, 800))
    ]);
  },

  rebuildMixNodes(sounds) {
    this.stopAllSoundNodes();
    sounds.forEach(sound => {
      this._soundNodes[sound.id] = this.createSoundNode(sound);
    });
  },

  createSoundNode(sound) {
    const gain = this._audioContext.createGain();
    gain.gain.value = this.volumeToGain(sound.volume || 0);
    gain.connect(this._masterGain);

    const nodes = { gain, oscillators: [], extraNodes: [], natureAudio: null, disposed: false };
    const now = this._audioContext.currentTime || 0;

    const createOsc = (type, freq, targetNode = gain) => {
      const osc = this._audioContext.createOscillator();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      osc.connect(targetNode);
      osc.start();
      nodes.oscillators.push(osc);
      return osc;
    };

    switch (sound.id) {
      case 'pure':
        createOsc('sine', sound.frequency || 1000);
        break;
      case 'triangle':
        createOsc('triangle', sound.frequency || 500);
        break;
      case 'square':
        createOsc('square', sound.frequency || 500);
        break;
      case 'am': {
        const ampGain = this._audioContext.createGain();
        ampGain.gain.value = 0.5;
        ampGain.connect(gain);

        const modGain = this._audioContext.createGain();
        modGain.gain.value = 0.5;
        modGain.connect(ampGain.gain);

        createOsc('sine', sound.carrierFreq || 1000, ampGain);
        createOsc('sine', sound.modFreq || 10, modGain);

        nodes.extraNodes.push(ampGain, modGain);
        break;
      }
      case 'narrow': {
        const center = sound.frequency || 4000;
        const bandwidth = Math.max(20, sound.bandwidth || 100);
        [-0.4, -0.2, 0, 0.2, 0.4].forEach(offset => {
          const freq = Math.max(80, center + bandwidth * offset);
          createOsc('sine', freq);
        });
        gain.gain.value = this.volumeToGain(sound.volume || 0) * 0.35;
        break;
      }
      case 'white': {
        [180, 420, 860, 1400, 2600, 4200].forEach(freq => createOsc('triangle', freq));
        gain.gain.value = this.volumeToGain(sound.volume || 0) * 0.22;
        break;
      }
      case 'pink': {
        [120, 260, 520, 900, 1600, 2800].forEach(freq => createOsc('sine', freq));
        gain.gain.value = this.volumeToGain(sound.volume || 0) * 0.28;
        break;
      }
      case 'nature': {
        const natureAudio = wx.createInnerAudioContext();
        natureAudio.loop = true;
        natureAudio.autoplay = false;

        nodes.natureAudio = natureAudio;
        gain.gain.value = 0;

        this.setNatureNodeVolume(nodes, sound);
        this.startNatureAudio(nodes, sound);
        break;
      }
      default:
        createOsc('sine', sound.frequency || 1000);
    }

    return nodes;
  },

  stopAllSoundNodes() {
    Object.keys(this._soundNodes).forEach(id => {
      const node = this._soundNodes[id];
      if (!node) {
        return;
      }

      node.disposed = true;

      if (node.natureAudio) {
        try {
          node.natureAudio.stop();
          node.natureAudio.destroy();
        } catch (error) {
          console.warn('停止自然音失败:', error);
        }
        node.natureAudio = null;
      }

      node.oscillators.forEach(osc => {
        try {
          osc.stop();
          osc.disconnect();
        } catch (error) {
          console.warn('停止振荡器失败:', error);
        }
      });

      node.extraNodes.forEach(extra => {
        try {
          extra.disconnect();
        } catch (error) {
          console.warn('断开附加节点失败:', error);
        }
      });

      try {
        node.gain.disconnect();
      } catch (error) {
        console.warn('断开增益节点失败:', error);
      }
    });

    this._soundNodes = {};
  },

  destroyAudioEngine() {
    this.stopAllSoundNodes();

    if (this._masterGain) {
      try {
        this._masterGain.disconnect();
      } catch (error) {
        console.warn('断开主增益失败:', error);
      }
      this._masterGain = null;
    }

    if (this._audioContext && typeof this._audioContext.close === 'function') {
      try {
        this._audioContext.close();
      } catch (error) {
        console.warn('关闭音频上下文失败:', error);
      }
    }

    this._audioContext = null;
  },

  // 开始计时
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

  // 清理定时器
  clearTimer() {
    if (this._timerInterval) {
      clearInterval(this._timerInterval);
      this._timerInterval = null;
    }
  },

  // 音量变化
  onVolumeChange(e) {
    const volume = parseInt(e.detail.value, 10);
    this.setData({ volume });

    if (this._masterGain && this._audioContext) {
      const now = this._audioContext.currentTime || 0;
      this._masterGain.gain.setTargetAtTime(this.volumeToGain(volume), now, 0.01);
    }
  },

  // 定时选择
  onTimerSelect(e) {
    const index = parseInt(e.currentTarget.dataset.index, 10);
    const minutes = this.data.timerOptions[index].value;

    const remainingTime = this.data.isPlaying && minutes > 0 ? minutes * 60 : 0;

    this.setData({
      timerMinutes: minutes,
      remainingTime,
      remainingTimeText: this.formatTime(remainingTime)
    });

    if (this.data.isPlaying) {
      this.startTimer();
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

  checkLoginAndLoadTreatmentTime() {
    const userInfo = app.globalData.userInfo || {};
    const openid = userInfo.openid || userInfo._openid;
    const isLoggedIn = !!openid;
    this.setData({ isLoggedIn });

    if (!isLoggedIn) {
      return;
    }

    this.loadCumulativeTreatmentTime();
  },

  loadCumulativeTreatmentTime() {
    wx.cloud.callFunction({
      name: 'updateTreatmentDuration',
      data: {
        action: 'get'
      },
      success: (res) => {
        const total = (res.result && res.result.data && res.result.data.totalDuration) || 0;
        this.setData({ totalPlayDuration: total });
      },
      fail: (err) => {
        console.error('读取累计治疗时长失败', err);
      }
    });
  },

  uploadTreatmentDuration(duration) {
    if (!this.data.isLoggedIn || !duration) {
      return;
    }

    wx.cloud.callFunction({
      name: 'updateTreatmentDuration',
      data: {
        action: 'add',
        duration
      },
      success: (res) => {
        const total = (res.result && res.result.data && res.result.data.totalDuration) || this.data.totalPlayDuration;
        this.setData({ totalPlayDuration: total });
        console.log('累计治疗时长更新成功', res);
      },
      fail: (err) => {
        console.error('累计治疗时长更新失败', err);
      }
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
      return;
    }

    wx.navigateBack();
  },

  volumeToGain(volume) {
    const normalized = Math.min(Math.max(volume / 100, 0), 1);
    return normalized * normalized;
  },

  getNatureSoundFile(subType) {
    return NATURE_SOUND_FILES[subType] || NATURE_SOUND_FILES.rain;
  },

  async resolveNatureAudioSrc(subType) {
    const soundFile = this.getNatureSoundFile(subType);
    if (this._natureUrlCache[soundFile.fileID]) {
      return this._natureUrlCache[soundFile.fileID];
    }

    const cacheUrl = (url) => {
      this._natureUrlCache[soundFile.fileID] = url;
      return url;
    };

    try {
      const res = await wx.cloud.getTempFileURL({
        fileList: [soundFile.fileID]
      });
      const file = res.fileList && res.fileList[0];
      const url = file && file.tempFileURL;

      if (url) {
        return cacheUrl(url);
      }

      console.warn('播放器前端获取自然音临时链接失败:', { subType, fileID: soundFile.fileID, file });
    } catch (error) {
      console.warn('播放器前端获取自然音临时链接异常:', { subType, fileID: soundFile.fileID, error });
    }

    try {
      const res = await wx.cloud.callFunction({
        name: 'getNatureSoundUrl',
        data: {
          subType,
          fileID: soundFile.fileID
        }
      });
      const result = res.result || {};

      if (result.code === 0 && result.url) {
        return cacheUrl(result.url);
      }

      console.warn('播放器云函数获取自然音临时链接失败:', result);
    } catch (error) {
      console.warn('播放器调用自然音链接云函数失败:', error);
    }

    throw new Error(`获取自然音链接失败：${soundFile.fileID}`);
  },

  getNatureOutputVolume(soundVolume = 0) {
    const normalizedSound = Math.min(Math.max(soundVolume / 100, 0), 1);
    const normalizedTotal = Math.min(Math.max((this.data.volume || 0) / 100, 0), 1);
    return normalizedSound * normalizedTotal;
  },

  setNatureNodeVolume(node, sound) {
    if (!node || !node.natureAudio || !sound) {
      return;
    }

    node.natureAudio.volume = this.getNatureOutputVolume(sound.volume || 0);
  },

  async startNatureAudio(node, sound) {
    if (!node || !node.natureAudio || !sound) {
      return;
    }

    try {
      const src = await this.resolveNatureAudioSrc(sound.subType || 'rain');
      if (node.disposed || !node.natureAudio) {
        return;
      }

      node.natureAudio.onError((error) => {
        if (node.disposed) {
          return;
        }

        console.error('播放器自然音播放错误:', error, src);
        wx.showToast({ title: '自然音播放失败', icon: 'none' });
        this.stopAllSoundNodes();
        this.setData({ isPlaying: false });
      });
      node.natureAudio.src = src;
      node.natureAudio.loop = true;
      this.setNatureNodeVolume(node, sound);
      node.natureAudio.play();
    } catch (error) {
      console.error('播放器播放自然音失败:', error);
      wx.showToast({ title: '自然音加载失败', icon: 'none' });
    }
  },

  // 格式化时间显示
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

