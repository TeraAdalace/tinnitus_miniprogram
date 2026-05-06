// pages/treatment/mixer/index.js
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
    // 声音类型列表
    soundTypes: [
      { id: 'nature', name: '自然音', icon: 'cloudy-sunny', color: '#52C41A', selected: false, volume: 60, subType: 'rain' },
      { id: 'pure', name: '纯音', icon: 'music', color: '#0052D9', selected: false, volume: 50, frequency: 1000 },
      { id: 'pink', name: '粉红噪音', icon: 'refresh', color: '#EB5757', selected: false, volume: 50 },
      { id: 'narrow', name: '窄带噪音', icon: 'file-copy', color: '#9B51E0', selected: false, volume: 50, frequency: 4000, bandwidth: 100 },
      { id: 'triangle', name: '三角波', icon: 'delta', color: '#F2994A', selected: false, volume: 50, frequency: 500 },
      { id: 'square', name: '方波', icon: 'chart-bar', color: '#F2C94C', selected: false, volume: 50, frequency: 500 },
      { id: 'white', name: '白噪音', icon: 'app', color: '#828282', selected: false, volume: 50 },
      { id: 'am', name: '调幅音', icon: 'curve', color: '#56CCF2', selected: false, volume: 50, carrierFreq: 1000, modFreq: 10 }
    ],
    // 自然音子类型
    natureSubTypes: [
      { id: 'rain', name: '雨声' },
      { id: 'stream', name: '溪流声' },
      { id: 'sea', name: '海浪声' },
      { id: 'bugs', name: '虫鸣声' },
      { id: 'wind', name: '风声' }
    ],
    // 定时关闭选项
    timerOptions: [
      { label: '不开启', value: 0 },
      { label: '15 分钟', value: 15 },
      { label: '30 分钟', value: 30 },
      { label: '1 小时', value: 60 },
      { label: '2 小时', value: 120 }
    ],
    selectedTimer: 0,
    totalVolume: 10,
    isPlaying: false,
    activePanel: null, // 当前展开的面板
    showNameDialog: false,
    soundName: ''
  },

  onLoad() {
    this._audioContext = null;
    this._masterGain = null;
    this._soundNodes = {};
    this._stopTimer = null;
    this._isStarting = false;
    this._audioInitErrorShown = false;
    this._natureUrlCache = {};

    this.ensureTreatmentAccess();
  },

  ensureTreatmentAccess() {
    const userInfo = app.globalData.userInfo || {};
    const openid = userInfo.openid || userInfo._openid;

    if (!openid) {
      app.globalData.loginRedirectPath = '/pages/treatment/mixer/index';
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
    this.stopMix();
  },

  onUnload() {
    this.stopMix();
    this.destroyAudioEngine();
  },

  // 切换声音类型选中状态
  onToggleSoundType(e) {
    const index = e.currentTarget.dataset.index;
    const soundTypes = this.data.soundTypes;
    soundTypes[index].selected = !soundTypes[index].selected;

    if (soundTypes[index].selected) {
      this.setData({
        soundTypes,
        activePanel: soundTypes[index].id
      });
    } else {
      this.setData({
        soundTypes,
        activePanel: null
      });
    }

    if (this.data.isPlaying) {
      this.rebuildMix();
    }

    console.log('切换声音类型:', soundTypes[index].name, '选中:', soundTypes[index].selected);
  },

  // 切换折叠面板
  onToggleCollapse(e) {
    const id = e.currentTarget.dataset.id;
    if (this.data.activePanel === id) {
      this.setData({ activePanel: null });
    } else {
      this.setData({ activePanel: id });
    }
  },

  // 更新单个声音音量
  onVolumeChange(e) {
    const id = e.currentTarget.dataset.id;
    const volume = parseInt(e.detail.value, 10);
    const soundTypes = this.data.soundTypes.map(item => {
      if (item.id === id) {
        return { ...item, volume };
      }
      return item;
    });
    this.setData({ soundTypes });
    this.applyRealtimeParams(id);
  },

  // 更新频率
  onFrequencyChange(e) {
    const id = e.currentTarget.dataset.id;
    const frequency = parseInt(e.detail.value, 10);
    const soundTypes = this.data.soundTypes.map(item => {
      if (item.id === id) {
        if (id === 'am') {
          return { ...item, carrierFreq: frequency };
        }
        return { ...item, frequency };
      }
      return item;
    });
    this.setData({ soundTypes });
    this.applyRealtimeParams(id);
  },

  // 更新带宽
  onBandwidthChange(e) {
    const id = e.currentTarget.dataset.id;
    const bandwidth = parseInt(e.detail.value, 10);
    const soundTypes = this.data.soundTypes.map(item => {
      if (item.id === id) {
        return { ...item, bandwidth };
      }
      return item;
    });
    this.setData({ soundTypes });
    this.applyRealtimeParams(id);
  },

  // 更新调制频率
  onModFreqChange(e) {
    const id = e.currentTarget.dataset.id;
    const modFreq = parseInt(e.detail.value, 10);
    const soundTypes = this.data.soundTypes.map(item => {
      if (item.id === id) {
        return { ...item, modFreq };
      }
      return item;
    });
    this.setData({ soundTypes });
    this.applyRealtimeParams(id);
  },

  // 更新自然音子类型
  onNatureSubTypeChange(e) {
    const id = e.currentTarget.dataset.id;
    const selectedIndex = parseInt(e.detail.value, 10);
    const selectedItem = this.data.natureSubTypes[selectedIndex] || this.data.natureSubTypes[0];
    const subType = selectedItem.id;

    const soundTypes = this.data.soundTypes.map(item => {
      if (item.id === id) {
        return { ...item, subType };
      }
      return item;
    });
    this.setData({ soundTypes });

    if (this.data.isPlaying && id === 'nature') {
      this.rebuildSingleSound('nature');
    }
  },

  // 更新总音量
  onTotalVolumeChange(e) {
    const volume = parseInt(e.detail.value, 10);
    this.setData({ totalVolume: volume });

    if (this.data.isPlaying && this._masterGain && this._audioContext) {
      const now = this._audioContext.currentTime || 0;
      this._masterGain.gain.setTargetAtTime(this.volumeToGain(volume), now, 0.01);
    }

    const natureSound = this.data.soundTypes.find(item => item.id === 'nature');
    const natureNode = this._soundNodes.nature;
    if (this.data.isPlaying && natureSound && natureNode) {
      this.setNatureNodeVolume(natureNode, natureSound);
    }
  },

  // 选择定时关闭
  onTimerChange(e) {
    const index = parseInt(e.detail.value, 10);
    const selectedTimer = this.data.timerOptions[index].value;
    this.setData({ selectedTimer });
    if (this.data.isPlaying) {
      this.applyStopTimer(selectedTimer);
    }
  },

  // 播放/暂停
  onPlayToggle() {
    if (this.data.isPlaying) {
      this.stopMix();
      return;
    }

    const selectedSounds = this.data.soundTypes.filter(s => s.selected);
    if (selectedSounds.length === 0) {
      wx.showToast({ title: '请先选择声音类型', icon: 'none' });
      return;
    }

    this.startMix();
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
      this._masterGain.gain.value = this.volumeToGain(this.data.totalVolume);
      this._masterGain.connect(this._audioContext.destination);
      return true;
    } catch (error) {
      console.error('初始化混音引擎失败:', error);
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

  // 开始混音播放
  async startMix() {
    if (this._isStarting) {
      return;
    }

    this._isStarting = true;

    try {
      if (!this.initAudioEngine()) {
        this.setData({ isPlaying: false });
        return;
      }

      await this.resumeAudioContext();
      this.rebuildMixNodes();
      this.setData({ isPlaying: true });
      this.applyStopTimer(this.data.selectedTimer);
      console.log('开始播放混音', this.getMixConfig());
    } catch (error) {
      console.error('开始混音失败:', error);
      this.stopMix();
      wx.showToast({ title: '播放失败，请重试', icon: 'none' });
    } finally {
      this._isStarting = false;
    }
  },

  // 停止混音播放
  stopMix() {
    this.clearStopTimer();
    this.stopAllSoundNodes();
    this.setData({ isPlaying: false });
  },

  // 重新构建整套混音节点
  rebuildMix() {
    if (!this.data.isPlaying || !this._audioContext) {
      return;
    }
    this.rebuildMixNodes();
  },

  rebuildMixNodes() {
    this.stopAllSoundNodes();
    const selectedSounds = this.data.soundTypes.filter(s => s.selected);

    selectedSounds.forEach(sound => {
      this._soundNodes[sound.id] = this.createSoundNode(sound);
    });
  },

  rebuildSingleSound(id) {
    if (!this.data.isPlaying || !this._audioContext) {
      return;
    }

    this.stopSoundNode(id);
    const sound = this.data.soundTypes.find(item => item.id === id && item.selected);
    if (!sound) {
      return;
    }
    this._soundNodes[id] = this.createSoundNode(sound);
  },

  // 创建单个声音节点
  createSoundNode(sound) {
    const gain = this._audioContext.createGain();
    gain.gain.value = this.volumeToGain(sound.volume || 0);
    gain.connect(this._masterGain);

    const nodes = { gain, oscillators: [], extraNodes: [], natureAudio: null, disposed: false };
    const now = this._audioContext.currentTime || 0;

    const createOsc = (type, freq, targetGain = gain) => {
      const osc = this._audioContext.createOscillator();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      osc.connect(targetGain);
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
        const offsets = [-0.4, -0.2, 0, 0.2, 0.4];
        offsets.forEach(offset => {
          const freq = Math.max(80, center + bandwidth * offset);
          createOsc('sine', freq);
        });
        gain.gain.value = this.volumeToGain(sound.volume || 0) * 0.35;
        break;
      }
      case 'white': {
        const freqs = [180, 420, 860, 1400, 2600, 4200];
        freqs.forEach(freq => createOsc('triangle', freq));
        gain.gain.value = this.volumeToGain(sound.volume || 0) * 0.22;
        break;
      }
      case 'pink': {
        const freqs = [120, 260, 520, 900, 1600, 2800];
        freqs.forEach(freq => createOsc('sine', freq));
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

  applyRealtimeParams(id) {
    if (!this.data.isPlaying) {
      return;
    }

    const sound = this.data.soundTypes.find(item => item.id === id);
    const node = this._soundNodes[id];

    if (id === 'nature') {
      this.setNatureNodeVolume(node, sound);
      return;
    }

    if (id === 'narrow' || id === 'white' || id === 'pink') {
      this.rebuildSingleSound(id);
      return;
    }
    if (!sound || !node || !this._audioContext) {
      return;
    }

    const now = this._audioContext.currentTime || 0;
    node.gain.gain.setTargetAtTime(this.volumeToGain(sound.volume || 0), now, 0.01);

    if (id === 'am') {
      const carrier = node.oscillators[0];
      const mod = node.oscillators[1];
      if (carrier) {
        carrier.frequency.setTargetAtTime(sound.carrierFreq || 1000, now, 0.01);
      }
      if (mod) {
        mod.frequency.setTargetAtTime(sound.modFreq || 10, now, 0.01);
      }
      return;
    }

    const freq = sound.frequency || 1000;
    node.oscillators.forEach(osc => {
      osc.frequency.setTargetAtTime(freq, now, 0.01);
    });
  },

  stopSoundNode(id) {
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

    delete this._soundNodes[id];
  },

  stopAllSoundNodes() {
    Object.keys(this._soundNodes).forEach(id => this.stopSoundNode(id));
  },

  applyStopTimer(minutes) {
    this.clearStopTimer();
    if (!minutes) {
      return;
    }

    this._stopTimer = setTimeout(() => {
      this.stopMix();
      wx.showToast({ title: '定时结束，已停止播放', icon: 'none' });
    }, minutes * 60 * 1000);
  },

  clearStopTimer() {
    if (this._stopTimer) {
      clearTimeout(this._stopTimer);
      this._stopTimer = null;
    }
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

      console.warn('前端获取自然音临时链接失败:', { subType, fileID: soundFile.fileID, file });
    } catch (error) {
      console.warn('前端获取自然音临时链接异常:', { subType, fileID: soundFile.fileID, error });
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

      console.warn('云函数获取自然音临时链接失败:', result);
    } catch (error) {
      console.warn('调用自然音链接云函数失败:', error);
    }

    throw new Error(`获取自然音链接失败：${soundFile.fileID}`);
  },

  getNatureOutputVolume(soundVolume = 0) {
    const normalizedSound = Math.min(Math.max(soundVolume / 100, 0), 1);
    const normalizedTotal = Math.min(Math.max((this.data.totalVolume || 0) / 100, 0), 1);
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

        console.error('自然音播放错误:', error, src);
        wx.showToast({ title: '自然音播放失败', icon: 'none' });
        this.stopSoundNode('nature');
      });
      node.natureAudio.src = src;
      node.natureAudio.loop = true;
      this.setNatureNodeVolume(node, sound);
      node.natureAudio.play();
    } catch (error) {
      console.error('播放自然音失败:', error);
      wx.showToast({ title: '自然音加载失败', icon: 'none' });
    }
  },

  // 获取混音配置
  getMixConfig() {
    const selectedSounds = this.data.soundTypes.filter(s => s.selected);
    return {
      sounds: selectedSounds,
      totalVolume: this.data.totalVolume,
      timer: this.data.selectedTimer
    };
  },

  // 试听
  onPreview() {
    const selectedSounds = this.data.soundTypes.filter(s => s.selected);
    if (selectedSounds.length === 0) {
      wx.showToast({ title: '请先选择声音类型', icon: 'none' });
      return;
    }
    this.setData({ isPlaying: true });
    console.log('试听混音', this.getMixConfig());
    wx.showToast({ title: '试听中...', icon: 'none' });
  },

  buildDefaultSoundName() {
    const selectedSounds = this.data.soundTypes.filter(item => item.selected);
    if (selectedSounds.length === 0) {
      return '';
    }

    if (selectedSounds.length === 1) {
      return selectedSounds[0].name;
    }

    return `混合音（${selectedSounds.length}种）`;
  },

  onNextStep() {
    const selectedSounds = this.data.soundTypes.filter(item => item.selected);
    if (selectedSounds.length === 0) {
      wx.showToast({ title: '请先选择声音类型', icon: 'none' });
      return;
    }

    const currentName = (this.data.soundName || '').trim();
    this.setData({
      showNameDialog: true,
      soundName: currentName || this.buildDefaultSoundName()
    });
  },

  onSoundNameInput(e) {
    const value = (e.detail && typeof e.detail.value !== 'undefined') ? e.detail.value : '';
    this.setData({ soundName: value });
  },

  onConfirmName() {
    const name = (this.data.soundName || '').trim();
    if (!name) {
      wx.showToast({ title: '请输入音声名称', icon: 'none' });
      return;
    }

    const selectedSounds = this.data.soundTypes.filter(item => item.selected);
    if (selectedSounds.length === 0) {
      wx.showToast({ title: '请先选择声音类型', icon: 'none' });
      return;
    }

    const userInfo = app.globalData.userInfo || {};
    const openid = userInfo.openid || userInfo._openid;
    if (!openid) {
      wx.showToast({ title: '请先登录后再保存', icon: 'none' });
      return;
    }

    const config = this.getMixConfig();
    app.globalData.treatmentConfig = config;
    app.globalData.soundName = name;

    wx.showLoading({ title: '保存中...' });

    wx.cloud.callFunction({
      name: 'saveSoundConfig',
      data: {
        name,
        config,
        createTime: Date.now()
      },
      success: (res) => {
        wx.hideLoading();
        if (res.result && res.result.success) {
          this.setData({
            showNameDialog: false,
            soundName: name
          });
          wx.showToast({ title: '保存成功', icon: 'success' });
          setTimeout(() => {
            wx.navigateTo({
              url: '/pages/treatment/player/index'
            });
          }, 300);
        } else {
          wx.showToast({
            title: (res.result && res.result.message) || '保存失败',
            icon: 'none'
          });
        }
      },
      fail: (err) => {
        wx.hideLoading();
        console.error('保存定制音声失败:', err);
        wx.showToast({ title: '保存失败', icon: 'none' });
      }
    });
  },

  onCancelName() {
    this.setData({ showNameDialog: false });
  },

  // 保存为处方
  onSavePrescription() {

    const selectedSounds = this.data.soundTypes.filter(s => s.selected);
    if (selectedSounds.length === 0) {
      wx.showToast({ title: '请先选择声音类型', icon: 'none' });
      return;
    }
    this.setData({ showSaveDialog: true });
  },

  // 输入处方名称
  onInputName(e) {
    this.setData({ prescriptionName: e.detail.value });
  },

  // 确认保存
  onConfirmSave() {
    const name = this.data.prescriptionName.trim();
    if (!name) {
      wx.showToast({ title: '请输入处方名称', icon: 'none' });
      return;
    }

    const app = getApp();
    const userInfo = app.globalData.userInfo;

    if (!userInfo || !userInfo.openid) {
      wx.showToast({ title: '请先登录', icon: 'none' });
      return;
    }

    wx.showLoading({ title: '保存中...' });

    // 调用云函数保存处方
    wx.cloud.callFunction({
      name: 'savePrescription',
      data: {
        openid: userInfo.openid,
        name: name,
        config: this.getMixConfig(),
        createTime: new Date().getTime()
      },
      success: (res) => {
        wx.hideLoading();
        if (res.result && res.result.success) {
          wx.showToast({ title: '保存成功', icon: 'success' });
          this.setData({ showSaveDialog: false, prescriptionName: '' });
        } else {
          wx.showToast({ title: '保存失败', icon: 'none' });
        }
      },
      fail: (err) => {
        wx.hideLoading();
        console.error('保存处方失败:', err);
        wx.showToast({ title: '保存失败', icon: 'none' });
      }
    });
  },

  // 取消保存
  onCancelSave() {
    this.setData({ showSaveDialog: false, prescriptionName: '' });
  },

  // 开始治疗
  onStartTreatment() {
    const selectedSounds = this.data.soundTypes.filter(s => s.selected);
    if (selectedSounds.length === 0) {
      wx.showToast({ title: '请先选择声音类型', icon: 'none' });
      return;
    }

    // 保存当前配置到全局数据，供播放器使用
    const config = this.getMixConfig();
    app.globalData.treatmentConfig = config;

    // 跳转到治疗播放器
    wx.navigateTo({
      url: '/pages/treatment/player/index'
    });
  },

  // 重置
  onReset() {
    wx.showModal({
      title: '重置确认',
      content: '确定要重置所有设置吗？',
      success: (res) => {
        if (res.confirm) {
          const soundTypes = this.data.soundTypes.map(item => ({
            ...item,
            selected: false,
            volume: item.id === 'nature' ? 60 : 50,
            frequency: item.frequency || 1000,
            subType: 'rain'
          }));
          this.setData({
            soundTypes,
            totalVolume: 70,
            selectedTimer: 0,
            isPlaying: false,
            activePanel: null
          });
        }
      }
    });
  },

  // 获取图标映射
  getIconName(iconName) {
    return iconName;
  },

  // 获取颜色
  getTypeColor(color) {
    return color;
  }
});
           