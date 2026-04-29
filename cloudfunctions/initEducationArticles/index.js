// 云函数入口文件
const cloud = require('wx-server-sdk')

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
})

const db = cloud.database()
const _ = db.command

// 云函数入口函数
exports.main = async (event) => {
  const { clearExisting = false } = event || {}
  const collection = db.collection('education_articles')

  const articles = [
    {
      title: '为什么会耳鸣？从听觉通路看耳鸣形成机制',
      summary: '耳鸣并非独立疾病，而是听觉系统与大脑适应性变化共同产生的主观声音体验。',
      cover: 'https://images.unsplash.com/photo-1516574187841-693083f69384?auto=format&fit=crop&w=1200&q=80',
      category: '病因科普',
      readCount: 12680,
      publishTime: 1738598400000,
      sections: [
        { type: 'p', text: '耳鸣是“没有外界声源却听到声音”的感受，常见为蝉鸣、嗡鸣、电流声。' },
        { type: 'h2', text: '听力下降后的中枢代偿' },
        { type: 'p', text: '当外周听觉输入减少时，大脑听觉中枢可能通过提高神经兴奋性进行代偿，这种异常放电可被感知为耳鸣。' },
        { type: 'h2', text: '常见诱因' },
        { type: 'p', text: '长期噪声暴露、睡眠不足、焦虑压力、耳部炎症、药物因素都可能诱发或加重耳鸣。' },
        { type: 'h2', text: '管理思路' },
        { type: 'p', text: '尽早评估听力、规律作息、减少噪声刺激，并结合声治疗与心理干预，可显著改善症状体验。' }
      ]
    },
    {
      title: '掩蔽疗法怎么用？一文看懂声音治疗的核心原则',
      summary: '掩蔽疗法通过合适的外部声音降低耳鸣显著性，帮助大脑逐步适应并减轻困扰。',
      cover: 'https://images.unsplash.com/photo-1527236438218-d82077ae1f85?auto=format&fit=crop&w=1200&q=80',
      category: '康复治疗',
      readCount: 8940,
      publishTime: 1738166400000,
      sections: [
        { type: 'p', text: '掩蔽疗法不是“把耳鸣彻底盖住”，而是寻找舒适、可长期聆听的声音背景。' },
        { type: 'h2', text: '声音选择建议' },
        { type: 'p', text: '可尝试纯音、窄带噪音、粉红噪音或自然音，优先选择不刺耳、可接受度高的类型。' },
        { type: 'h2', text: '音量与时长' },
        { type: 'p', text: '建议从较低音量开始，逐步微调；每日固定时段训练比偶尔长时间播放更有效。' },
        { type: 'h2', text: '疗效观察' },
        { type: 'p', text: '通常需持续数周评估变化，关注睡眠、情绪、注意力和耳鸣烦扰度的改善趋势。' }
      ]
    },
    {
      title: '耳鸣与焦虑互相放大？认知行为策略这样练',
      summary: '负性注意和灾难化解释会放大耳鸣痛苦，认知行为训练可帮助打破恶性循环。',
      cover: 'https://images.unsplash.com/photo-1474418397713-7ede21d49118?auto=format&fit=crop&w=1200&q=80',
      category: '心理疏导',
      readCount: 6320,
      publishTime: 1737561600000,
      sections: [
        { type: 'p', text: '耳鸣本身未必持续增强，但“越怕越关注”会让主观困扰显著增加。' },
        { type: 'h2', text: '识别自动化想法' },
        { type: 'p', text: '如“我永远好不了了”“今晚肯定睡不着”，先记录再评估其真实性与证据。' },
        { type: 'h2', text: '注意力转移训练' },
        { type: 'p', text: '采用呼吸计数、环境声音扫描、任务专注法，把注意从耳鸣拉回当下活动。' },
        { type: 'h2', text: '建立可执行计划' },
        { type: 'p', text: '设置固定起居、放松时段与运动目标，让身体和情绪系统逐步稳定。' }
      ]
    },
    {
      title: '日常护耳清单：这 8 个习惯能减少耳鸣波动',
      summary: '通过管理噪声、睡眠、咖啡因与压力水平，可有效降低耳鸣日内波动和突发加重。',
      cover: 'https://images.unsplash.com/photo-1544367567-0f2fcb009e0b?auto=format&fit=crop&w=1200&q=80',
      category: '生活方式',
      readCount: 7215,
      publishTime: 1737043200000,
      sections: [
        { type: 'h2', text: '1. 控制环境噪声' },
        { type: 'p', text: '嘈杂场景佩戴合适防护，不建议长时间处于高分贝环境。' },
        { type: 'h2', text: '2. 规律睡眠节律' },
        { type: 'p', text: '固定入睡和起床时间，避免熬夜后耳鸣敏感性上升。' },
        { type: 'h2', text: '3. 适量咖啡因与酒精' },
        { type: 'p', text: '观察个人触发因素，逐步减少让耳鸣加重的饮食习惯。' },
        { type: 'h2', text: '4. 每日放松练习' },
        { type: 'p', text: '10-15 分钟呼吸放松或渐进性肌肉放松，可帮助降低自主神经紧张水平。' }
      ]
    },
    {
      title: '什么时候该就医？耳鸣危险信号与检查路径',
      summary: '出现单侧突发、伴听力急降或眩晕等情况，应尽快到耳鼻喉科进行规范评估。',
      cover: 'https://images.unsplash.com/photo-1504813184591-01572f98c85f?auto=format&fit=crop&w=1200&q=80',
      category: '就医指南',
      readCount: 5088,
      publishTime: 1736524800000,
      sections: [
        { type: 'p', text: '大多数耳鸣可通过规范管理改善，但以下情况需及时就医排查。' },
        { type: 'h2', text: '需要尽快就诊的信号' },
        { type: 'p', text: '单侧突发耳鸣、听力骤降、明显眩晕、搏动性耳鸣、伴神经系统症状等。' },
        { type: 'h2', text: '常见检查' },
        { type: 'p', text: '纯音测听、声导抗、耳内镜、必要时影像学检查，用于定位病因并制定干预方案。' },
        { type: 'h2', text: '就诊准备' },
        { type: 'p', text: '记录耳鸣发生时间、音调变化、诱发因素和睡眠情绪情况，有助于医生快速判断。' }
      ]
    }
  ]

  try {
    if (clearExisting) {
      const all = await collection.field({ _id: true }).limit(1000).get()
      await Promise.all((all.data || []).map(item => collection.doc(item._id).remove()))
    }

    const titles = articles.map(item => item.title)
    const existsRes = await collection.where({ title: _.in(titles) }).field({ title: true }).get()
    const existsSet = new Set((existsRes.data || []).map(item => item.title))

    const toInsert = articles
      .filter(item => !existsSet.has(item.title))
      .map(item => ({
        ...item,
        createTime: Date.now(),
        updateTime: Date.now()
      }))

    if (toInsert.length === 0) {
      return {
        code: 0,
        success: true,
        inserted: 0,
        skipped: articles.length,
        message: '无需导入，文章已存在'
      }
    }

    const addResults = await Promise.all(toInsert.map(item => collection.add({ data: item })))

    return {
      code: 0,
      success: true,
      inserted: addResults.length,
      skipped: articles.length - addResults.length,
      message: '导入成功'
    }
  } catch (error) {
    console.error('[初始化科普文章] 失败', error)
    return {
      code: -1,
      success: false,
      error,
      message: '导入失败'
    }
  }
}
