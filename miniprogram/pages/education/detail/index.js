// pages/education/detail/index.js
Page({
  data: {
    loading: false,
    article: null
  },

  onLoad(options) {
    const id = options && options.id;
    if (!id) {
      wx.showToast({ title: '文章参数缺失', icon: 'none' });
      return;
    }

    this.loadDetail(id);
  },

  async loadDetail(id) {
    this.setData({ loading: true });

    try {
      const db = wx.cloud.database();
      const res = await db.collection('education_articles').doc(id).get();
      const data = res.data || null;

      if (!data) {
        wx.showToast({ title: '文章不存在', icon: 'none' });
        return;
      }

      this.setData({
        article: {
          ...data,
          cover: data.cover || 'https://images.unsplash.com/photo-1516574187841-693083f69384?ixlib=rb-1.2.1&auto=format&fit=crop&w=800&q=80',
          displayDate: this.formatDate(data.publishTime),
          sections: Array.isArray(data.sections) ? data.sections : this.buildSectionsFromText(data.content || '')
        }
      });

      wx.setNavigationBarTitle({ title: data.title || '科普详情' });
    } catch (error) {
      console.error('加载科普详情失败:', error);
      wx.showToast({ title: '详情加载失败', icon: 'none' });
    } finally {
      this.setData({ loading: false });
    }
  },

  buildSectionsFromText(content) {
    const text = (content || '').trim();
    if (!text) {
      return [];
    }

    return text
      .split(/\n+/)
      .map(item => item.trim())
      .filter(Boolean)
      .map(item => ({ type: 'p', text: item }));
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
