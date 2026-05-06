// pages/treatment/list/index.js
const app = getApp();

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
    // 页面显示时检查登录状态并刷新列表
    this.checkLoginStatus();
  },

  // 检查登录状态
  checkLoginStatus() {
    const userInfo = app.globalData.userInfo || {};
    const openid = userInfo.openid || userInfo._openid;
    const isLoggedIn = !!openid;
    const isPaid = !!userInfo.isPaid;

    this.setData({
      isLoggedIn,
      isPaid
    });

    if (isLoggedIn && isPaid) {
      this.loadSoundConfigs();
      return;
    }

    this.setData({
      loading: false,
      soundConfigs: []
    });
  },

  onPayTreatment() {
    wx.showModal({
      title: '确认开通治疗服务',
      content: '将前往沙箱支付页面查看付费内容与金额，支付完成后即可使用治疗列表、音声播放与定制功能。',
      confirmText: '确认开通',
      success: ({ confirm }) => {
        if (!confirm) {
          return;
        }

        wx.navigateTo({
          url: '/pages/payment/treatment/index?from=treatment'
        });
      }
    });
  },

  // 加载音声配置列表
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
          // 格式化日期
          const formattedConfigs = configs.map(item => ({
            ...item,
            formattedDate: this.formatDate(item.createTime)
          }));
          this.setData({
            soundConfigs: formattedConfigs
          });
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

  // 播放音声
  onPlaySound(e) {
    const index = e.currentTarget.dataset.index;
    const config = this.data.soundConfigs[index];

    // 保存配置到全局数据，供播放器使用
    app.globalData.treatmentConfig = config.config;
    app.globalData.soundName = config.name;

    // 跳转到播放器
    wx.navigateTo({
      url: '/pages/treatment/player/index'
    });
  },

  // 删除音声
  onDeleteSound(e) {
    const index = e.currentTarget.dataset.index;
    const config = this.data.soundConfigs[index];

    wx.showModal({
      title: '确认删除',
      content: `确定要删除"${config.name}"吗？`,
      success: (res) => {
        if (res.confirm) {
          this.deleteSoundConfig(config._id);
        }
      }
    });
  },

  // 删除音声配置
  deleteSoundConfig(id) {
    wx.showLoading({ title: '删除中...' });

    wx.cloud.callFunction({
      name: 'deleteSoundConfig',
      data: { id: id },
      success: (res) => {
        wx.hideLoading();
        if (res.result && res.result.success) {
          wx.showToast({ title: '删除成功', icon: 'success' });
          // 刷新列表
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

  // 获取声音类型名称
  getSoundTypeName(type) {
    const typeMap = {
      nature: '自然音',
      pure: '纯音',
      pink: '粉红噪音',
      narrow: '窄带噪音',
      triangle: '三角波',
      square: '方波',
      white: '白噪音',
      am: '调幅音'
    };
    return typeMap[type] || '未知类型';
  },

  // 获取声音类型图标
  getSoundTypeIcon(type) {
    const iconMap = {
      nature: 'cloudy-sunny',
      pure: 'music',
      pink: 'refresh',
      narrow: 'file-copy',
      triangle: 'delta',
      square: 'chart-bar',
      white: 'app',
      am: 'curve'
    };
    return iconMap[type] || 'sound';
  },

  // 获取声音类型颜色
  getSoundTypeColor(type) {
    const colorMap = {
      nature: '#52C41A',
      pure: '#0052D9',
      pink: '#EB5757',
      narrow: '#9B51E0',
      triangle: '#F2994A',
      square: '#F2C94C',
      white: '#828282',
      am: '#56CCF2'
    };
    return colorMap[type] || '#9CA3AF';
  },

  // 获取声音数量描述
  getSoundsCountDesc(config) {
    const count = config.config && config.config.sounds ? config.config.sounds.length : 0;
    return count === 1 ? '1种声音' : `${count}种声音混音`;
  },

  // 格式化时间
  formatTime(timestamp) {
    if (!timestamp) return '';
    const date = new Date(timestamp);
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    const hour = String(date.getHours()).padStart(2, '0');
    const minute = String(date.getMinutes()).padStart(2, '0');
    return `${month}-${day} ${hour}:${minute}`;
  },

  // 格式化日期
  formatDate(timestamp) {
    if (!timestamp) return '';
    const date = new Date(timestamp);
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  },

  // 跳转到混音器
  goToMixer() {
    if (!this.data.isPaid) {
      wx.showToast({ title: '请先开通治疗服务', icon: 'none' });
      return;
    }

    wx.navigateTo({
      url: '/pages/treatment/mixer/index'
    });
  },

  // 跳转到个人页面
  goToProfile() {
    wx.switchTab({
      url: '/pages/profile/index/index'
    });
  }
});