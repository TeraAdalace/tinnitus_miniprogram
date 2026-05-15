const CHANNELS = ['left', 'right'];

const NATURE_SOUND_FILES = {
  stream: { fileID: 'cloud://wechatapp-0gkjvh9574d5f16c.7765-wechatapp-0gkjvh9574d5f16c-1407893130/sounds/小溪流.m4a' },
  sea: { fileID: 'cloud://wechatapp-0gkjvh9574d5f16c.7765-wechatapp-0gkjvh9574d5f16c-1407893130/sounds/自然海浪声.m4a' },
  bugs: { fileID: 'cloud://wechatapp-0gkjvh9574d5f16c.7765-wechatapp-0gkjvh9574d5f16c-1407893130/sounds/虫鸣.m4a' },
  rain: { fileID: 'cloud://wechatapp-0gkjvh9574d5f16c.7765-wechatapp-0gkjvh9574d5f16c-1407893130/sounds/雨声.m4a' },
  wind: { fileID: 'cloud://wechatapp-0gkjvh9574d5f16c.7765-wechatapp-0gkjvh9574d5f16c-1407893130/sounds/风声.m4a' }
};

function createDefaultSoundTypes() {
  return [
    { id: 'nature', name: '自然音', icon: 'cloudy-sunny', color: '#52C41A', selected: false, volume: 60, subType: 'rain' },
    { id: 'pure', name: '纯音', icon: 'music', color: '#0052D9', selected: false, volume: 50, frequency: 1000 },
    { id: 'pink', name: '粉红噪音', icon: 'refresh', color: '#EB5757', selected: false, volume: 50 },
    { id: 'narrow', name: '窄带噪音', icon: 'file-copy', color: '#9B51E0', selected: false, volume: 50, frequency: 4000, bandwidth: 100 },
    { id: 'triangle', name: '三角波', icon: 'delta', color: '#F2994A', selected: false, volume: 50, frequency: 500 },
    { id: 'square', name: '方波', icon: 'chart-bar', color: '#F2C94C', selected: false, volume: 50, frequency: 500 },
    { id: 'white', name: '白噪音', icon: 'app', color: '#828282', selected: false, volume: 50 },
    { id: 'am', name: '调幅音', icon: 'curve', color: '#56CCF2', selected: false, volume: 50, carrierFreq: 1000, modFreq: 10 }
  ];
}

function cloneSounds(sounds) {
  return JSON.parse(JSON.stringify(Array.isArray(sounds) ? sounds : []));
}

function numberOr(value, fallback) {
  const next = Number(value);
  return Number.isFinite(next) ? next : fallback;
}

function volumeToGain(volume) {
  const normalized = Math.min(Math.max(numberOr(volume, 0) / 100, 0), 1);
  return normalized * normalized;
}

function normalizeChannelConfig(channelConfig, fallbackVolume) {
  const source = channelConfig || {};
  return {
    sounds: cloneSounds(source.sounds),
    totalVolume: Math.min(Math.max(numberOr(source.totalVolume, fallbackVolume), 0), 100)
  };
}

function normalizeTreatmentConfig(config) {
  const source = config || {};
  const timer = numberOr(source.timer, 0);

  if (source.audioMode === 'stereo' && source.channels) {
    const leftFallback = source.channelVolumes && source.channelVolumes.left;
    const rightFallback = source.channelVolumes && source.channelVolumes.right;
    const left = normalizeChannelConfig(source.channels.left, numberOr(leftFallback, numberOr(source.totalVolume, 70)));
    const right = normalizeChannelConfig(source.channels.right, numberOr(rightFallback, numberOr(source.totalVolume, 70)));

    return {
      version: 2,
      audioMode: 'stereo',
      channels: { left, right },
      channelVolumes: { left: left.totalVolume, right: right.totalVolume },
      totalVolume: Math.max(left.totalVolume, right.totalVolume),
      timer
    };
  }

  const legacySounds = cloneSounds(source.sounds);
  const totalVolume = Math.min(Math.max(numberOr(source.totalVolume, 70), 0), 100);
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
  };
}

function getAllSounds(config) {
  const normalized = normalizeTreatmentConfig(config);
  return CHANNELS.reduce((list, channel) => list.concat(normalized.channels[channel].sounds), []);
}

function hasPlayableSounds(config) {
  return getAllSounds(config).length > 0;
}

function getNatureSoundFile(subType) {
  return NATURE_SOUND_FILES[subType] || NATURE_SOUND_FILES.rain;
}

class StereoMixerEngine {
  constructor() {
    this._audioContext = null;
    this._merger = null;
    this._channelGains = {};
    this._soundNodes = { left: {}, right: {} };
    this._natureUrlCache = {};
    this._natureBufferCache = {};
    this._audioInitErrorShown = false;
  }

  initAudioEngine() {
    if (this._audioContext && this._merger && this._channelGains.left && this._channelGains.right) {
      return true;
    }

    try {
      if (typeof wx.createWebAudioContext === 'function') {
        this._audioContext = wx.createWebAudioContext();
      } else if (typeof WebAudioContext !== 'undefined') {
        this._audioContext = new WebAudioContext();
      } else if (typeof AudioContext !== 'undefined') {
        this._audioContext = new AudioContext();
      }

      if (!this._audioContext || typeof this._audioContext.createChannelMerger !== 'function') {
        throw new Error('当前基础库不支持立体声 Web Audio');
      }

      this._merger = this._audioContext.createChannelMerger(2);
      this._channelGains.left = this._audioContext.createGain();
      this._channelGains.right = this._audioContext.createGain();
      this._channelGains.left.gain.value = 0;
      this._channelGains.right.gain.value = 0;
      this._channelGains.left.connect(this._merger, 0, 0);
      this._channelGains.right.connect(this._merger, 0, 1);
      this._merger.connect(this._audioContext.destination);
      return true;
    } catch (error) {
      console.error('初始化立体声混音引擎失败:', error);
      if (!this._audioInitErrorShown) {
        this._audioInitErrorShown = true;
        wx.showToast({ title: '当前设备不支持该音频能力', icon: 'none' });
      }
      return false;
    }
  }

  async resumeAudioContext() {
    if (!this._audioContext || typeof this._audioContext.resume !== 'function') {
      return;
    }
    const result = this._audioContext.resume();
    if (!result || typeof result.then !== 'function') {
      return;
    }
    await Promise.race([
      result.catch(() => null),
      new Promise(resolve => setTimeout(resolve, 800))
    ]);
  }

  async start(channelConfigs) {
    if (!this.initAudioEngine()) {
      return false;
    }
    await this.resumeAudioContext();
    this.stopAllSoundNodes();

    CHANNELS.forEach(channel => {
      const channelConfig = normalizeChannelConfig(channelConfigs && channelConfigs[channel], 0);
      this.setChannelVolume(channel, channelConfig.totalVolume);
      channelConfig.sounds.forEach((sound, index) => {
        const key = sound.instanceId || `${sound.id}_${index}`;
        this._soundNodes[channel][key] = this.createSoundNode(sound, channel);
      });
    });

    return true;
  }

  setChannelVolume(channel, volume) {
    const gain = this._channelGains[channel];
    if (!gain || !this._audioContext) {
      return;
    }
    const now = this._audioContext.currentTime || 0;
    const targetGain = volumeToGain(volume);
    try {
      gain.gain.cancelScheduledValues(now);
      gain.gain.setValueAtTime(targetGain, now);
    } catch (error) {
      gain.gain.value = targetGain;
    }
  }

  setOscillatorFrequency(oscillator, frequency) {
    if (!oscillator || !oscillator.frequency || !this._audioContext) {
      return false;
    }
    const nextFrequency = Math.max(1, numberOr(frequency, 1));
    const now = this._audioContext.currentTime || 0;
    try {
      oscillator.frequency.cancelScheduledValues(now);
      oscillator.frequency.setValueAtTime(nextFrequency, now);
    } catch (error) {
      oscillator.frequency.value = nextFrequency;
    }
    return true;
  }

  createSoundNode(sound, channel) {
    const gain = this._audioContext.createGain();
    gain.gain.value = volumeToGain(sound.volume || 0);
    gain.connect(this._channelGains[channel]);

    const nodes = { gain, oscillators: [], extraNodes: [], sources: [], disposed: false, volumeScale: 1 };
    const now = this._audioContext.currentTime || 0;

    const createOsc = (type, freq, targetNode = gain) => {
      const osc = this._audioContext.createOscillator();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      osc.connect(targetNode);
      osc.start();
      nodes.oscillators.push(osc);
      return osc;
    };

    switch (sound.id) {
      case 'pure':
        createOsc('sine', sound.frequency || 1000);
        break;
      case 'triangle':
        createOsc('triangle', sound.frequency || 500);
        break;
      case 'square':
        createOsc('square', sound.frequency || 500);
        break;
      case 'am': {
        const ampGain = this._audioContext.createGain();
        ampGain.gain.value = 0.5;
        ampGain.connect(gain);
        const modGain = this._audioContext.createGain();
        modGain.gain.value = 0.5;
        modGain.connect(ampGain.gain);
        createOsc('sine', sound.carrierFreq || 1000, ampGain);
        createOsc('sine', sound.modFreq || 10, modGain);
        nodes.extraNodes.push(ampGain, modGain);
        break;
      }
      case 'narrow': {
        const center = sound.frequency || 4000;
        const bandwidth = Math.max(20, sound.bandwidth || 100);
        [-0.4, -0.2, 0, 0.2, 0.4].forEach(offset => {
          createOsc('sine', Math.max(80, center + bandwidth * offset));
        });
        nodes.volumeScale = 0.35;
        gain.gain.value = volumeToGain(sound.volume || 0) * nodes.volumeScale;
        break;
      }
      case 'white':
        [180, 420, 860, 1400, 2600, 4200].forEach(freq => createOsc('triangle', freq));
        nodes.volumeScale = 0.22;
        gain.gain.value = volumeToGain(sound.volume || 0) * nodes.volumeScale;
        break;
      case 'pink':
        [120, 260, 520, 900, 1600, 2800].forEach(freq => createOsc('sine', freq));
        nodes.volumeScale = 0.28;
        gain.gain.value = volumeToGain(sound.volume || 0) * nodes.volumeScale;
        break;
      case 'nature':
        this.startNatureBufferSource(nodes, sound);
        break;
      default:
        createOsc('sine', sound.frequency || 1000);
    }

    return nodes;
  }

  async startNatureBufferSource(nodes, sound) {
    try {
      const buffer = await this.loadNatureBuffer(sound.subType || 'rain');
      if (nodes.disposed || !this._audioContext) {
        return;
      }
      const source = this._audioContext.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      source.connect(nodes.gain);
      source.start(0);
      nodes.sources.push(source);
    } catch (error) {
      console.error('自然音加载失败:', error);
      wx.showToast({ title: '自然音加载失败', icon: 'none' });
    }
  }

  async loadNatureBuffer(subType) {
    const soundFile = getNatureSoundFile(subType);
    const cacheKey = soundFile.fileID;
    if (this._natureBufferCache[cacheKey]) {
      return this._natureBufferCache[cacheKey];
    }
    const src = await this.resolveNatureAudioSrc(subType);
    const arrayBuffer = await this.requestArrayBuffer(src);
    const buffer = await this.decodeAudioData(arrayBuffer);
    this._natureBufferCache[cacheKey] = buffer;
    return buffer;
  }

  async resolveNatureAudioSrc(subType) {
    const soundFile = getNatureSoundFile(subType);
    if (this._natureUrlCache[soundFile.fileID]) {
      return this._natureUrlCache[soundFile.fileID];
    }
    const cacheUrl = (url) => {
      this._natureUrlCache[soundFile.fileID] = url;
      return url;
    };

    try {
      const res = await wx.cloud.getTempFileURL({ fileList: [soundFile.fileID] });
      const file = res.fileList && res.fileList[0];
      if (file && file.tempFileURL) {
        return cacheUrl(file.tempFileURL);
      }
    } catch (error) {
      console.warn('前端获取自然音临时链接异常:', error);
    }

    const res = await wx.cloud.callFunction({
      name: 'getNatureSoundUrl',
      data: { subType, fileID: soundFile.fileID }
    });
    const result = res.result || {};
    if (result.code === 0 && result.url) {
      return cacheUrl(result.url);
    }
    throw new Error(`获取自然音链接失败：${soundFile.fileID}`);
  }

  requestArrayBuffer(url) {
    return new Promise((resolve, reject) => {
      wx.request({
        url,
        responseType: 'arraybuffer',
        success: (res) => {
          if (res.statusCode >= 200 && res.statusCode < 300 && res.data) {
            resolve(res.data);
            return;
          }
          reject(new Error(`自然音下载失败：${res.statusCode}`));
        },
        fail: reject
      });
    });
  }

  decodeAudioData(arrayBuffer) {
    return new Promise((resolve, reject) => {
      const result = this._audioContext.decodeAudioData(arrayBuffer, resolve, reject);
      if (result && typeof result.then === 'function') {
        result.then(resolve).catch(reject);
      }
    });
  }

  setSoundVolume(channel, key, volume) {
    const node = this._soundNodes[channel] && this._soundNodes[channel][key];
    if (!node || !node.gain || !this._audioContext) {
      return false;
    }
    const now = this._audioContext.currentTime || 0;
    const targetGain = volumeToGain(volume) * (node.volumeScale || 1);
    try {
      node.gain.gain.cancelScheduledValues(now);
      node.gain.gain.setValueAtTime(targetGain, now);
    } catch (error) {
      node.gain.gain.value = targetGain;
    }
    return true;
  }

  setSoundParams(channel, key, sound) {
    const node = this._soundNodes[channel] && this._soundNodes[channel][key];
    if (!node || !sound || !this._audioContext) {
      return false;
    }

    switch (sound.id) {
      case 'pure':
        return this.setOscillatorFrequency(node.oscillators[0], numberOr(sound.frequency, 1000));
      case 'triangle':
      case 'square':
        return this.setOscillatorFrequency(node.oscillators[0], numberOr(sound.frequency, 500));
      case 'am': {
        if (node.oscillators.length < 2) {
          return false;
        }
        const carrierUpdated = this.setOscillatorFrequency(node.oscillators[0], numberOr(sound.carrierFreq, 1000));
        const modUpdated = this.setOscillatorFrequency(node.oscillators[1], numberOr(sound.modFreq, 10));
        return carrierUpdated && modUpdated;
      }
      case 'narrow': {
        const offsets = [-0.4, -0.2, 0, 0.2, 0.4];
        if (node.oscillators.length < offsets.length) {
          return false;
        }
        const center = numberOr(sound.frequency, 4000);
        const bandwidth = Math.max(20, numberOr(sound.bandwidth, 100));
        return offsets.every((offset, index) => (
          this.setOscillatorFrequency(node.oscillators[index], Math.max(80, center + bandwidth * offset))
        ));
      }
      default:
        return false;
    }
  }

  stopSoundNode(channel, id) {
    const node = this._soundNodes[channel] && this._soundNodes[channel][id];
    if (!node) {
      return;
    }
    node.disposed = true;
    node.sources.forEach(source => {
      try { source.stop(0); source.disconnect(); } catch (error) { console.warn('停止音频源失败:', error); }
    });
    node.oscillators.forEach(osc => {
      try { osc.stop(); osc.disconnect(); } catch (error) { console.warn('停止振荡器失败:', error); }
    });
    node.extraNodes.forEach(extra => {
      try { extra.disconnect(); } catch (error) { console.warn('断开附加节点失败:', error); }
    });
    try { node.gain.disconnect(); } catch (error) { console.warn('断开增益节点失败:', error); }
    delete this._soundNodes[channel][id];
  }

  stopAllSoundNodes() {
    CHANNELS.forEach(channel => {
      Object.keys(this._soundNodes[channel] || {}).forEach(id => this.stopSoundNode(channel, id));
      this._soundNodes[channel] = {};
    });
  }

  destroy() {
    this.stopAllSoundNodes();
    CHANNELS.forEach(channel => {
      if (this._channelGains[channel]) {
        try { this._channelGains[channel].disconnect(); } catch (error) { console.warn('断开声道增益失败:', error); }
      }
    });
    this._channelGains = {};
    if (this._merger) {
      try { this._merger.disconnect(); } catch (error) { console.warn('断开声道合并节点失败:', error); }
      this._merger = null;
    }
    if (this._audioContext && typeof this._audioContext.close === 'function') {
      try { this._audioContext.close(); } catch (error) { console.warn('关闭音频上下文失败:', error); }
    }
    this._audioContext = null;
  }
}

module.exports = {
  CHANNELS,
  createDefaultSoundTypes,
  normalizeTreatmentConfig,
  hasPlayableSounds,
  getAllSounds,
  StereoMixerEngine
};
