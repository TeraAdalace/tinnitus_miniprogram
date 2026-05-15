// 云函数入口文件
const cloud = require('wx-server-sdk')

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })

const db = cloud.database()

function numberOr(value, fallback) {
  const next = Number(value)
  return Number.isFinite(next) ? next : fallback
}

function cloneSounds(sounds) {
  return JSON.parse(JSON.stringify(Array.isArray(sounds) ? sounds : []))
}

function normalizeChannelConfig(channelConfig, fallbackVolume) {
  const source = channelConfig || {}
  const totalVolume = Math.min(Math.max(numberOr(source.totalVolume, fallbackVolume), 0), 100)
  return { sounds: cloneSounds(source.sounds), totalVolume }
}

function normalizeSoundConfig(config = {}) {
  const timer = numberOr(config.timer, 0)
  if (config.audioMode === 'stereo' && config.channels) {
    const leftFallback = config.channelVolumes && config.channelVolumes.left
    const rightFallback = config.channelVolumes && config.channelVolumes.right
    const left = normalizeChannelConfig(config.channels.left, numberOr(leftFallback, numberOr(config.totalVolume, 70)))
    const right = normalizeChannelConfig(config.channels.right, numberOr(rightFallback, numberOr(config.totalVolume, 70)))
    return {
      version: 2,
      audioMode: 'stereo',
      channels: { left, right },
      channelVolumes: { left: left.totalVolume, right: right.totalVolume },
      totalVolume: Math.max(left.totalVolume, right.totalVolume),
      timer
    }
  }

  const totalVolume = Math.min(Math.max(numberOr(config.totalVolume, 70), 0), 100)
  const legacySounds = cloneSounds(config.sounds)
  return {
    version: 2,
    audioMode: 'stereo',
    channels: {
      left: { sounds: cloneSounds(legacySounds), totalVolume },
      right: { sounds: cloneSounds(legacySounds), totalVolume }
    },
    channelVolumes: { left: totalVolume, right: totalVolume },
    totalVolume,
    timer
  }
}

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext()
  const openid = wxContext.OPENID

  try {
    const res = await db.collection('sound_configs')
      .where({ _openid: openid })
      .orderBy('createTime', 'desc')
      .get()

    const data = (res.data || []).map(item => ({
      ...item,
      config: normalizeSoundConfig(item.config)
    }))

    return { code: 0, success: true, data, message: 'success' }
  } catch (err) {
    console.error('[获取音声配置] 失败', err)
    return { code: -1, success: false, error: err, message: 'get failed' }
  }
}
