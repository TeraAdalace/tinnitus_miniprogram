// pages/education/list/index.js
Page({
  data: {
    loading: false,
    articles: []
  },

  onLoad() {
    this.loadArticles();
  },

  onPullDownRefresh() {
    this.loadArticles();
  },

  async loadArticles() {
    this.setData({ loading: true });

    try {
      const db = wx.cloud.database();
      const res = await db.collection('education_articles').orderBy('publishTime', 'desc').get();

      const articles = (res.data || []).map(item => ({
        ...item,
        categoryText: item.category || '科普',
        displayDate: this.formatDate(item.publishTime),
        readCountText: this.formatReadCount(item.readCount || 0),
        cover: item.cover || 'https://images.unsplash.com/photo-1516574187841-693083f69384?ixlib=rb-1.2.1&auto=format&fit=crop&w=800&q=80'
      }));

      this.setData({ articles });
    } catch (error) {
      console.error('加载科普文章失败:', error);
      wx.showToast({ title: '文章加载失败', icon: 'none' });
    } finally {
      this.setData({ loading: false });
      wx.stopPullDownRefresh();
    }
  },

  onGoDetail(e) {
    const id = e.currentTarget.dataset.id;
    if (!id) {
      wx.showToast({ title: '文章信息异常', icon: 'none' });
      return;
    }

    wx.navigateTo({
      url: `/pages/education/detail/index?id=${id}`
    });
  },

  formatReadCount(count) {
    if (count >= 10000) {
      return `${(count / 10000).toFixed(1)}w`;
    }
    return `${count}`;
  },

  formatDate(value) {
    if (!value) {
      return '';
    }

    const date = new Date(value);
    if (Number.isNaN(date.getTime())) {
      return '';
    }

    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }
});
