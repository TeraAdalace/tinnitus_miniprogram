// 云函数入口文件
const cloud = require('wx-server-sdk')

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
})

const SOUND_FILE_IDS = {
  stream: 'cloud://wechatapp-0gkjvh9574d5f16c.7765-wechatapp-0gkjvh9574d5f16c-1407893130/sounds/小溪流.m4a',
  sea: 'cloud://wechatapp-0gkjvh9574d5f16c.7765-wechatapp-0gkjvh9574d5f16c-1407893130/sounds/自然海浪声.m4a',
  bugs: 'cloud://wechatapp-0gkjvh9574d5f16c.7765-wechatapp-0gkjvh9574d5f16c-1407893130/sounds/虫鸣.m4a',
  rain: 'cloud://wechatapp-0gkjvh9574d5f16c.7765-wechatapp-0gkjvh9574d5f16c-1407893130/sounds/雨声.m4a',
  wind: 'cloud://wechatapp-0gkjvh9574d5f16c.7765-wechatapp-0gkjvh9574d5f16c-1407893130/sounds/风声.m4a'
}

function isValidNatureFileID(fileID) {
  return typeof fileID === 'string' && fileID.startsWith('cloud://') && fileID.includes('/sounds/')
}

exports.main = async (event) => {
  const subType = event.subType || 'rain'
  const fileID = SOUND_FILE_IDS[subType] || SOUND_FILE_IDS.rain

  try {
    const res = await cloud.getTempFileURL({
      fileList: [fileID]
    })
    const file = res.fileList && res.fileList[0]
    const tempFileURL = file && file.tempFileURL

    if (!tempFileURL) {
      return {
        code: -1,
        subType,
        fileID,
        file,
        message: '获取自然音临时链接失败'
      }
    }

    return {
      code: 0,
      subType,
      fileID,
      url: tempFileURL
    }
  } catch (err) {
    console.error('[getNatureSoundUrl] failed', err)
    return {
      code: -1,
      fileID,
      error: err,
      message: err.message || '获取自然音链接失败'
    }
  }
}
