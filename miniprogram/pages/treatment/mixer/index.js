// pages/treatment/mixer/index.js
const app = getApp();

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
      { id: 'bird', name: '鸟鸣声' }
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
    totalVolume: 70,
    isPlaying: false,
    activePanel: null, // 当前展开的面板
    showSaveDialog: false,
    prescriptionName: ''
  },

  onLoad() {
    // 页面加载
  },

  // 切换声音类型选中状态
  onToggleSoundType(e) {
    const index = e.currentTarget.dataset.index;
    const soundTypes = this.data.soundTypes;
    soundTypes[index].selected = !soundTypes[index].selected;

    // 选中时展开对应面板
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
    const volume = parseInt(e.detail.value);
    const soundTypes = this.data.soundTypes.map(item => {
      if (item.id === id) {
        return { ...item, volume };
      }
      return item;
    });
    this.setData({ soundTypes });
  },

  // 更新频率
  onFrequencyChange(e) {
    const id = e.currentTarget.dataset.id;
    const frequency = parseInt(e.detail.value);
    const soundTypes = this.data.soundTypes.map(item => {
      if (item.id === id) {
        return { ...item, frequency };
      }
      return item;
    });
    this.setData({ soundTypes });
  },

  // 更新带宽
  onBandwidthChange(e) {
    const id = e.currentTarget.dataset.id;
    const bandwidth = parseInt(e.detail.value);
    const soundTypes = this.data.soundTypes.map(item => {
      if (item.id === id) {
        return { ...item, bandwidth };
      }
      return item;
    });
    this.setData({ soundTypes });
  },

  // 更新调制频率
  onModFreqChange(e) {
    const id = e.currentTarget.dataset.id;
    const modFreq = parseInt(e.detail.value);
    const soundTypes = this.data.soundTypes.map(item => {
      if (item.id === id) {
        return { ...item, modFreq };
      }
      return item;
    });
    this.setData({ soundTypes });
  },

  // 更新自然音子类型
  onNatureSubTypeChange(e) {
    const id = e.currentTarget.dataset.id;
    const subType = e.detail.value;
    const soundTypes = this.data.soundTypes.map(item => {
      if (item.id === id) {
        return { ...item, subType };
      }
      return item;
    });
    this.setData({ soundTypes });
  },

  // 更新总音量
  onTotalVolumeChange(e) {
    const volume = parseInt(e.detail.value);
    this.setData({ totalVolume: volume });
  },

  // 选择定时关闭
  onTimerChange(e) {
    const index = parseInt(e.detail.value);
    this.setData({ selectedTimer: this.data.timerOptions[index].value });
  },

  // 播放/暂停
  onPlayToggle() {
    const isPlaying = !this.data.isPlaying;
    this.setData({ isPlaying });

    // 检查是否有选中的声音
    const selectedSounds = this.data.soundTypes.filter(s => s.selected);
    if (selectedSounds.length === 0 && isPlaying) {
      wx.showToast({ title: '请先选择声音类型', icon: 'none' });
      this.setData({ isPlaying: false });
      return;
    }

    if (isPlaying) {
      console.log('开始播放混音', this.getMixConfig());
    } else {
      console.log('暂停播放');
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
