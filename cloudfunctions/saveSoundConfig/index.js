// 云函数入口文件
const cloud = require('wx-server-sdk')

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })

const db = cloud.database()
const soundConfigCollection = db.collection('sound_configs')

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

function hasPlayableSounds(config) {
  return ['left', 'right'].some(channel => config.channels[channel].sounds.length > 0)
}

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext()
  const openid = wxContext.OPENID
  const { name, config, createTime } = event
  const soundName = typeof name === 'string' ? name.trim() : ''
  const normalizedConfig = normalizeSoundConfig(config)
  const now = createTime || Date.now()

  if (!soundName) {
    return { code: -2, success: false, message: 'name required' }
  }

  if (!hasPlayableSounds(normalizedConfig)) {
    return { code: -3, success: false, message: 'sound config required' }
  }

  try {
    const res = await soundConfigCollection.add({
      data: {
        _openid: openid,
        name: soundName,
        config: normalizedConfig,
        createTime: now,
        updateTime: now
      }
    })

    return { code: 0, success: true, data: { _id: res._id }, message: 'success' }
  } catch (err) {
    console.error('[保存音声配置] 失败', err)
    return { code: -1, success: false, error: err, message: 'save failed' }
  }
}
