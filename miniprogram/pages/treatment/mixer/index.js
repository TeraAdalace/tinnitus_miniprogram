// pages/treatment/mixer/index.js
const app = getApp();
const {
  createDefaultSoundTypes,
  hasPlayableSounds,
  StereoMixerEngine
} = require('../../../utils/stereoMixer');

const CHANNEL_TEXT = {
  left: { title: '左声道定制', desc: '当前仅试听左耳声道，右声道保持静音', step: '1/2', next: '下一步' },
  right: { title: '右声道定制', desc: '当前仅试听右耳声道，左声道保持静音', step: '2/2', next: '下一步' }
};

const DEFAULT_NATURE_NAME = '雨声';

Page({
  data: {
    soundTypes: createDefaultSoundTypes(),
    soundItems: [],
    natureSubTypes: [
      { id: 'rain', name: '雨声' },
      { id: 'stream', name: '溪流声' },
      { id: 'sea', name: '海浪声' },
      { id: 'bugs', name: '虫鸣声' },
      { id: 'wind', name: '风声' }
    ],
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
    activePanel: null,
    currentChannel: 'left',
    channelTitle: CHANNEL_TEXT.left.title,
    channelDesc: CHANNEL_TEXT.left.desc,
    channelStepText: CHANNEL_TEXT.left.step,
    nextButtonText: CHANNEL_TEXT.left.next,
    channelConfigs: {
      left: null,
      right: null
    },
    showNameDialog: false,
    soundName: ''
  },

  onLoad() {
    this._stereoEngine = new StereoMixerEngine();
    this._stopTimer = null;
    this._isStarting = false;
    this._pendingStartOptions = null;
    this.ensureTreatmentAccess();
    this.refreshSoundTypeCounts([]);
    wx.setNavigationBarTitle({ title: CHANNEL_TEXT.left.title });
  },

  ensureTreatmentAccess() {
    const userInfo = app.globalData.userInfo || {};
    const openid = userInfo.openid || userInfo._openid;

    if (!openid) {
      app.globalData.loginRedirectPath = '/pages/treatment/mixer/index';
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
    this.stopMix();
  },

  onUnload() {
    this.stopMix();
    if (this._stereoEngine) {
      this._stereoEngine.destroy();
    }
  },

  onAddSoundItem(e) {
    const index = parseInt(e.currentTarget.dataset.index, 10);
    const soundType = this.data.soundTypes[index];
    if (!soundType) {
      return;
    }

    const item = this.createSoundItem(soundType);
    const soundItems = this.data.soundItems.concat(item);
    const normalizedItems = this.updateSoundItems(soundItems, { activePanel: item.instanceId });

    if (this.data.isPlaying) {
      this.rebuildMix(this.createCurrentChannelConfig(normalizedItems));
    }
  },

  createSoundItem(soundType) {
    const sameTypeCount = this.data.soundItems.filter(item => item.id === soundType.id).length;
    const instanceIndex = sameTypeCount + 1;
    const instanceId = `${soundType.id}_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
    const soundItem = {
      ...soundType,
      selected: true,
      instanceId,
      instanceIndex,
      trackTitle: `${soundType.name} #${instanceIndex}`
    };

    if (soundItem.id === 'nature') {
      soundItem.subType = soundItem.subType || 'rain';
      soundItem.natureName = this.getNatureSubTypeName(soundItem.subType);
    }

    return soundItem;
  },

  refreshSoundTypeCounts(soundItems) {
    const soundTypes = createDefaultSoundTypes().map(type => ({
      ...type,
      count: soundItems.filter(item => item.id === type.id).length
    }));
    this.setData({ soundTypes });
  },

  updateSoundItems(soundItems, extra = {}) {
    const normalizedItems = soundItems.map(item => ({
      ...item,
      natureName: item.id === 'nature' ? this.getNatureSubTypeName(item.subType || 'rain') : item.natureName
    }));
    const soundTypes = createDefaultSoundTypes().map(type => ({
      ...type,
      count: normalizedItems.filter(item => item.id === type.id).length
    }));

    this.setData({
      soundItems: normalizedItems,
      soundTypes,
      ...extra
    });

    return normalizedItems;
  },

  updateSoundItem(instanceId, updater, options = {}) {
    const soundItems = this.data.soundItems.map(item => {
      if (item.instanceId !== instanceId) {
        return item;
      }
      const patch = typeof updater === 'function' ? updater(item) : updater;
      return { ...item, ...patch };
    });
    const normalizedItems = this.updateSoundItems(soundItems);
    const normalizedItem = normalizedItems.find(item => item.instanceId === instanceId);

    if (this.data.isPlaying && options.rebuild !== false) {
      const appliedLive = options.applyLive && this._stereoEngine && normalizedItem
        ? this._stereoEngine.setSoundParams(this.data.currentChannel, instanceId, normalizedItem)
        : false;
      if (!appliedLive) {
        this.rebuildMix(this.createCurrentChannelConfig(normalizedItems));
      }
    }
  },

  createCurrentChannelConfig(soundItems = this.data.soundItems, totalVolume = this.data.totalVolume) {
    return {
      sounds: JSON.parse(JSON.stringify(soundItems)),
      totalVolume
    };
  },

  getEventNumber(e) {
    const detail = e && e.detail;
    const rawValue = detail && typeof detail.value !== 'undefined' ? detail.value : detail;
    const value = Array.isArray(rawValue) ? rawValue[0] : rawValue;
    const numberValue = Number(value);
    return Number.isFinite(numberValue) ? numberValue : null;
  },

  onDeleteSoundItem(e) {
    const instanceId = e.currentTarget.dataset.instanceId;
    const soundItems = this.data.soundItems.filter(item => item.instanceId !== instanceId);
    const activePanel = this.data.activePanel === instanceId ? null : this.data.activePanel;
    const normalizedItems = this.updateSoundItems(soundItems, { activePanel });

    if (this.data.isPlaying) {
      this.rebuildMix(this.createCurrentChannelConfig(normalizedItems));
    }
  },

  onToggleCollapse(e) {
    const instanceId = e.currentTarget.dataset.instanceId;
    this.setData({ activePanel: this.data.activePanel === instanceId ? null : instanceId });
  },

  onVolumeChange(e) {
    const instanceId = e.currentTarget.dataset.instanceId;
    const volume = this.getEventNumber(e);
    if (volume === null) {
      return;
    }

    this.updateSoundItem(instanceId, { volume }, { rebuild: false });
    if (this.data.isPlaying && this._stereoEngine) {
      this._stereoEngine.setSoundVolume(this.data.currentChannel, instanceId, volume);
    }
  },

  onFrequencyChange(e) {
    const instanceId = e.currentTarget.dataset.instanceId;
    const frequency = this.getEventNumber(e);
    if (frequency === null) {
      return;
    }
    this.updateSoundItem(instanceId, item => (item.id === 'am' ? { carrierFreq: frequency } : { frequency }), { applyLive: true });
  },

  onBandwidthChange(e) {
    const instanceId = e.currentTarget.dataset.instanceId;
    const bandwidth = this.getEventNumber(e);
    if (bandwidth === null) {
      return;
    }
    this.updateSoundItem(instanceId, { bandwidth }, { applyLive: true });
  },

  onModFreqChange(e) {
    const instanceId = e.currentTarget.dataset.instanceId;
    const modFreq = this.getEventNumber(e);
    if (modFreq === null) {
      return;
    }
    this.updateSoundItem(instanceId, { modFreq }, { applyLive: true });
  },

  onNatureSubTypeChange(e) {
    const instanceId = e.currentTarget.dataset.instanceId;
    const selectedIndex = this.getEventNumber(e);
    if (selectedIndex === null) {
      return;
    }
    const selectedItem = this.data.natureSubTypes[selectedIndex] || this.data.natureSubTypes[0];
    this.updateSoundItem(instanceId, { subType: selectedItem.id, natureName: selectedItem.name });
  },

  onTotalVolumeChange(e) {
    const totalVolume = this.getEventNumber(e);
    if (totalVolume === null) {
      return;
    }
    this.setData({ totalVolume });
    if (this.data.isPlaying && this._stereoEngine) {
      this._stereoEngine.setChannelVolume(this.data.currentChannel, totalVolume);
    }
  },

  onTimerChange(e) {
    const index = parseInt(e.detail.value, 10);
    const selectedTimer = this.data.timerOptions[index].value;
    this.setData({ selectedTimer });
    if (this.data.isPlaying) {
      this.applyStopTimer(selectedTimer);
    }
  },

  onPlayToggle() {
    if (this.data.isPlaying) {
      this.stopMix();
      return;
    }
    this.startMix();
  },

  async startMix(options = {}) {
    if (this._isStarting) {
      this._pendingStartOptions = options;
      return;
    }

    const currentConfig = options.currentConfig || this.getCurrentChannelConfig();
    if (currentConfig.sounds.length === 0) {
      if (!options.silent) {
        wx.showToast({ title: '请先添加声音项', icon: 'none' });
      }
      this.stopMix();
      return;
    }

    this._isStarting = true;
    try {
      const channelConfigs = {
        left: { sounds: [], totalVolume: 0 },
        right: { sounds: [], totalVolume: 0 }
      };
      channelConfigs[this.data.currentChannel] = currentConfig;

      const ok = await this._stereoEngine.start(channelConfigs);
      if (!ok) {
        this.setData({ isPlaying: false });
        return;
      }

      this.setData({ isPlaying: true });
      this.applyStopTimer(this.data.selectedTimer);
    } catch (error) {
      console.error('开始声道试听失败:', error);
      this.stopMix();
      wx.showToast({ title: '播放失败，请重试', icon: 'none' });
    } finally {
      this._isStarting = false;
      const pendingStartOptions = this._pendingStartOptions;
      this._pendingStartOptions = null;
      if (pendingStartOptions && this.data.isPlaying) {
        this.startMix(pendingStartOptions);
      }
    }
  },

  rebuildMix(currentConfig) {
    if (!this.data.isPlaying) {
      return;
    }
    this.startMix({ silent: true, currentConfig });
  },

  stopMix() {
    this._pendingStartOptions = null;
    this.clearStopTimer();
    if (this._stereoEngine) {
      this._stereoEngine.stopAllSoundNodes();
    }
    this.setData({ isPlaying: false });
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

  getCurrentChannelConfig() {
    return this.createCurrentChannelConfig();
  },

  saveCurrentChannelDraft() {
    const config = this.getCurrentChannelConfig();
    const key = `channelConfigs.${this.data.currentChannel}`;
    this.setData({ [key]: config });
    return config;
  },

  getStereoMixConfig(overrides = {}) {
    const left = overrides.left || this.data.channelConfigs.left || { sounds: [], totalVolume: 0 };
    const right = overrides.right || this.data.channelConfigs.right || { sounds: [], totalVolume: 0 };
    return {
      version: 2,
      audioMode: 'stereo',
      channels: {
        left: JSON.parse(JSON.stringify(left)),
        right: JSON.parse(JSON.stringify(right))
      },
      channelVolumes: {
        left: left.totalVolume || 0,
        right: right.totalVolume || 0
      },
      totalVolume: Math.max(left.totalVolume || 0, right.totalVolume || 0),
      timer: this.data.selectedTimer
    };
  },

  buildDefaultSoundName(config) {
    const leftCount = config.channels.left.sounds.length;
    const rightCount = config.channels.right.sounds.length;
    if (leftCount && rightCount) {
      return `双耳定制音（左${leftCount}项/右${rightCount}项）`;
    }
    if (leftCount) {
      return `左耳定制音（${leftCount}项）`;
    }
    return `右耳定制音（${rightCount}项）`;
  },

  onNextStep() {
    this.stopMix();
    const draft = this.saveCurrentChannelDraft();

    if (this.data.currentChannel === 'left') {
      this.switchToChannel('right');
      wx.showToast({ title: draft.sounds.length ? '左声道已保存' : '左声道保持静音', icon: 'none' });
      return;
    }

    const config = this.getStereoMixConfig({ right: draft });
    if (!hasPlayableSounds(config)) {
      wx.showToast({ title: '请至少添加一个声音项', icon: 'none' });
      return;
    }

    const currentName = (this.data.soundName || '').trim();
    this.setData({
      showNameDialog: true,
      soundName: currentName || this.buildDefaultSoundName(config)
    });
  },

  switchToChannel(channel) {
    const meta = CHANNEL_TEXT[channel];
    this.setData({
      currentChannel: channel,
      channelTitle: meta.title,
      channelDesc: meta.desc,
      channelStepText: meta.step,
      nextButtonText: meta.next,
      soundItems: [],
      totalVolume: 10,
      activePanel: null,
      isPlaying: false
    });
    this.refreshSoundTypeCounts([]);
    wx.setNavigationBarTitle({ title: meta.title });
  },

  onSoundNameInput(e) {
    const value = e.detail && typeof e.detail.value !== 'undefined' ? e.detail.value : '';
    this.setData({ soundName: value });
  },

  onConfirmName() {
    const name = (this.data.soundName || '').trim();
    if (!name) {
      wx.showToast({ title: '请输入音声名称', icon: 'none' });
      return;
    }

    const userInfo = app.globalData.userInfo || {};
    const openid = userInfo.openid || userInfo._openid;
    if (!openid) {
      wx.showToast({ title: '请先登录后再保存', icon: 'none' });
      return;
    }

    const right = this.data.currentChannel === 'right' ? this.getCurrentChannelConfig() : this.data.channelConfigs.right;
    const config = this.getStereoMixConfig({ right });
    if (!hasPlayableSounds(config)) {
      wx.showToast({ title: '请至少添加一个声音项', icon: 'none' });
      return;
    }

    app.globalData.treatmentConfig = config;
    app.globalData.soundName = name;
    wx.showLoading({ title: '保存中...' });

    wx.cloud.callFunction({
      name: 'saveSoundConfig',
      data: { name, config, createTime: Date.now() },
      success: (res) => {
        wx.hideLoading();
        if (res.result && res.result.success) {
          this.setData({ showNameDialog: false, soundName: name });
          wx.showToast({ title: '保存成功', icon: 'success' });
          setTimeout(() => wx.navigateTo({ url: '/pages/treatment/player/index' }), 300);
          return;
        }
        wx.showToast({ title: (res.result && res.result.message) || '保存失败', icon: 'none' });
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

  onReset() {
    wx.showModal({
      title: '重置确认',
      content: `确定要重置${this.data.currentChannel === 'left' ? '左' : '右'}声道全部声音项吗？`,
      success: (res) => {
        if (!res.confirm) {
          return;
        }
        this.stopMix();
        this.updateSoundItems([], { totalVolume: 10, activePanel: null });
      }
    });
  },

  getNatureSubTypeName(subType) {
    const target = this.data.natureSubTypes.find(item => item.id === subType);
    return target ? target.name : DEFAULT_NATURE_NAME;
  }
});
