// pages/treatment/list/index.js
const app = getApp();
const { normalizeTreatmentConfig, getAllSounds } = require('../../../utils/stereoMixer');

Page({
  data: {
    soundConfigs: [],
    loading: false,
    isLoggedIn: false,
    isPaid: false
  },

  onLoad() {
    this.checkLoginStatus();
  },

  onShow() {
    this.checkLoginStatus();
  },

  checkLoginStatus() {
    const userInfo = app.globalData.userInfo || {};
    const openid = userInfo.openid || userInfo._openid;
    const isLoggedIn = !!openid;
    const isPaid = !!userInfo.isPaid;

    this.setData({ isLoggedIn, isPaid });

    if (isLoggedIn && isPaid) {
      this.loadSoundConfigs();
      return;
    }

    this.setData({ loading: false, soundConfigs: [] });
  },

  onPayTreatment() {
    wx.showModal({
      title: '确认开通治疗服务',
      content: '将前往沙箱支付页面查看付费内容与金额，支付完成后即可使用治疗列表、音声播放与定制功能。',
      confirmText: '确认开通',
      success: ({ confirm }) => {
        if (!confirm) return;
        wx.navigateTo({ url: '/pages/payment/treatment/index?from=treatment' });
      }
    });
  },

  loadSoundConfigs() {
    const userInfo = app.globalData.userInfo || {};
    const openid = userInfo.openid || userInfo._openid;
    if (!openid) {
      this.setData({ isLoggedIn: false });
      return;
    }

    this.setData({ loading: true });
    wx.cloud.callFunction({
      name: 'getSoundConfigs',
      success: (res) => {
        this.setData({ loading: false });
        if (res.result && res.result.success) {
          const configs = res.result.data || [];
          this.setData({ soundConfigs: configs.map(item => this.formatSoundConfigItem(item)) });
        } else {
          wx.showToast({ title: '加载失败', icon: 'none' });
        }
      },
      fail: (err) => {
        this.setData({ loading: false });
        console.error('加载音声配置失败:', err);
        wx.showToast({ title: '加载失败', icon: 'none' });
      }
    });
  },

  onPlaySound(e) {
    const index = e.currentTarget.dataset.index;
    const config = this.data.soundConfigs[index];
    app.globalData.treatmentConfig = config.config;
    app.globalData.soundName = config.name;
    wx.navigateTo({ url: '/pages/treatment/player/index' });
  },

  onDeleteSound(e) {
    const index = e.currentTarget.dataset.index;
    const config = this.data.soundConfigs[index];
    wx.showModal({
      title: '确认删除',
      content: `确定要删除"${config.name}"吗？`,
      success: (res) => {
        if (res.confirm) this.deleteSoundConfig(config._id);
      }
    });
  },

  deleteSoundConfig(id) {
    wx.showLoading({ title: '删除中...' });
    wx.cloud.callFunction({
      name: 'deleteSoundConfig',
      data: { id },
      success: (res) => {
        wx.hideLoading();
        if (res.result && res.result.success) {
          wx.showToast({ title: '删除成功', icon: 'success' });
          this.loadSoundConfigs();
        } else {
          wx.showToast({ title: '删除失败', icon: 'none' });
        }
      },
      fail: (err) => {
        wx.hideLoading();
        console.error('删除音声配置失败:', err);
        wx.showToast({ title: '删除失败', icon: 'none' });
      }
    });
  },

  getSoundTypeName(type) {
    const typeMap = { nature: '自然音', pure: '纯音', pink: '粉红噪音', narrow: '窄带噪音', triangle: '三角波', square: '方波', white: '白噪音', am: '调幅音' };
    return typeMap[type] || '未知类型';
  },

  getSoundTypeIcon(type) {
    const iconMap = { nature: 'cloudy-sunny', pure: 'music', pink: 'refresh', narrow: 'file-copy', triangle: 'delta', square: 'chart-bar', white: 'app', am: 'curve' };
    return iconMap[type] || 'sound';
  },

  getSoundTypeColor(type) {
    const colorMap = { nature: '#52C41A', pure: '#0052D9', pink: '#EB5757', narrow: '#9B51E0', triangle: '#F2994A', square: '#F2C94C', white: '#828282', am: '#56CCF2' };
    return colorMap[type] || '#9CA3AF';
  },

  formatSoundConfigItem(item) {
    const config = normalizeTreatmentConfig(item.config);
    const allSounds = getAllSounds(config);
    const primarySound = allSounds[0] || { id: 'mix', name: '静音' };
    const leftCount = config.channels.left.sounds.length;
    const rightCount = config.channels.right.sounds.length;
    const primaryColor = this.getSoundTypeColor(primarySound.id);
    const primaryIcon = this.getSoundTypeIcon(primarySound.id);

    return {
      ...item,
      config,
      formattedDate: this.formatDate(item.createTime),
      primaryColor,
      primaryIcon,
      soundTags: allSounds.map(sound => ({
        ...sound,
        tagName: sound.trackTitle || sound.name || this.getSoundTypeName(sound.id),
        tagColor: sound.color || this.getSoundTypeColor(sound.id) || primaryColor,
        tagIcon: sound.icon || this.getSoundTypeIcon(sound.id) || primaryIcon
      })),
      soundCountText: `左${leftCount}项 / 右${rightCount}项`,
      volumeText: `左${config.channels.left.totalVolume || 0}% / 右${config.channels.right.totalVolume || 0}%`,
      timerText: config.timer ? `${config.timer}分钟` : '不开启'
    };
  },

  formatDate(timestamp) {
    if (!timestamp) return '';
    const date = new Date(timestamp);
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  },

  goToMixer() {
    if (!this.data.isPaid) {
      wx.showToast({ title: '请先开通治疗服务', icon: 'none' });
      return;
    }
    wx.navigateTo({ url: '/pages/treatment/mixer/index' });
  },

  goToProfile() {
    wx.switchTab({ url: '/pages/profile/index/index' });
  }
});
