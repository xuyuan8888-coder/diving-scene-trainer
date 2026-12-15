const store = require('../../utils/store')
const system = require('../../utils/system')

// 改视频资源后把这个版本号 +1，旧缓存自动失效
const VIDEO_CACHE_VER = 'v2'

// video 组件的 src 真机只认 网络地址 / 本地临时路径 / 云文件ID，
// 直接写代码包路径 /assets/xx.mp4 在开发者工具能播，真机就是黑屏。
// 所以先把包内文件拷到用户目录，再用拷出来的路径播。
function ensureVideoFile (slug) {
  if (!slug) return ''
  let fs
  try { fs = wx.getFileSystemManager() } catch (e) { return '' }
  const root = (wx.env && wx.env.USER_DATA_PATH) || 'wxfile://usr'
  const dest = root + '/dv_' + VIDEO_CACHE_VER + '_' + slug + '.mp4'
  try {
    fs.accessSync(dest)
    return dest
  } catch (e) {}
  const candidates = ['/assets/videos/' + slug + '.mp4', 'assets/videos/' + slug + '.mp4']
  for (let i = 0; i < candidates.length; i++) {
    try {
      fs.copyFileSync(candidates[i], dest)
      return dest
    } catch (e1) {}
  }
  for (let i = 0; i < candidates.length; i++) {
    try {
      const buf = fs.readFileSync(candidates[i])
      fs.writeFileSync(dest, buf)
      return dest
    } catch (e2) {}
  }
  console.warn('[video] 复制包内文件失败', slug)
  return ''
}

// 解析场景素材：内置动画 slug / 本机相册图片或视频（local:文件名）
const VIDEO_EXT = ['mp4', 'mov', 'm4v', '3gp', 'webm']

function resolveMedia (media) {
  if (!media) return { kind: '', src: '', missing: false }
  if (typeof media === 'string' && media.indexOf('local:') === 0) {
    const name = media.slice(6)
    const ext = (name.match(/\.([a-zA-Z0-9]+)$/) || ['', ''])[1].toLowerCase()
    const kind = VIDEO_EXT.indexOf(ext) > -1 ? 'video' : 'image'
    const root = (wx.env && wx.env.USER_DATA_PATH) || 'wxfile://usr'
    const p = root + '/' + name
    try {
      wx.getFileSystemManager().accessSync(p)
      return { kind: kind, src: p, missing: false }
    } catch (e) {
      return { kind: kind, src: '', missing: true }
    }
  }
  const src = ensureVideoFile(media)
  return { kind: 'video', src: src, missing: !src }
}

Page({
  data: {
    navH: 44,
    safeBottom: 0,
    cat: null,
    cats: [],
    scene: null,
    chars: [],
    fontCls: 'md',
    idx: 0,
    total: 0,
    pct: 0,
    answerSheet: false,
    catSheet: false,
    streak: 0,
    bestStreak: 0,
    burst: false,
    reviewMode: false,
    reviewCount: 0,
    bubbles: [],
    ripples: [],
    empty: false,
    vibrate: true,
    videoState: '',
    videoTip: '',
    videoErr: '',
    videoSrc: '',
    videoReady: false,
    mediaKind: ''
  },

  onLoad (options) {
    const nav = system.getNav()
    const settings = store.getSettings()
    this.order = []
    this.setData({
      navH: nav.navH,
      safeBottom: nav.safeBottom,
      bubbles: system.makeBubbles(16, 7),
      vibrate: settings.vibrate !== false
    })
    this.catId = options.catId || ''
    this.loadCategory(this.catId)
  },

  onUnload () {
    this.persist()
  },

  onHide () {
    this.persist()
  },

  /* ---------------- 数据 ---------------- */

  loadCategory (catId) {
    const cat = store.getCategory(catId)
    if (!cat) {
      wx.showToast({ title: '分类不存在', icon: 'none' })
      setTimeout(function () { wx.navigateBack() }, 600)
      return
    }
    const scenes = store.getScenes(catId)
    const cats = store.getCategories().map(function (c) {
      const s = store.catSummary(c.id)
      return { id: c.id, name: c.name, emoji: c.emoji, total: s.total, review: s.review, accent: c.accent }
    })
    if (!scenes.length) {
      this.setData({ cat: cat, cats: cats, empty: true, total: 0, scene: null })
      return
    }

    const prog = store.getProgress(catId)
    const ids = scenes.map(function (s) { return s.id })
    let order = (prog.order || []).filter(function (id) { return ids.indexOf(id) > -1 })
    if (order.length !== ids.length) {
      order = ids.slice()
      prog.idx = 0
    }
    let idx = Math.min(Math.max(0, prog.idx || 0), order.length - 1)

    this.order = order
    this.setData({
      cat: cat,
      cats: cats,
      empty: false,
      reviewMode: false,
      reviewCount: cats.filter(function (c) { return c.id === catId })[0].review
    })
    this.showIndex(idx)
  },

  showIndex (idx) {
    const sceneId = this.order[idx]
    const scene = store.getScene(sceneId)
    if (!scene) return
    if (!Array.isArray(scene.tips)) scene.tips = []
    const chars = []
    const text = scene.title || ''
    for (let i = 0; i < text.length; i++) {
      chars.push({ c: text[i] === ' ' ? '\u00A0' : text[i], i: i })
    }
    let fontCls = 'md'
    if (text.length <= 3) fontCls = 'xl'
    else if (text.length <= 6) fontCls = 'lg'
    else if (text.length > 12) fontCls = 'sm'

    this.index = idx
    this.setData({
      scene: scene,
      chars: chars,
      fontCls: fontCls,
      idx: idx,
      total: this.order.length,
      pct: Math.round((idx + 1) * 100 / this.order.length),
      answerSheet: false
    })
  },

  persist () {
    if (this.data.reviewMode || !this.catId || !this.order || !this.order.length) return
    store.saveProgress(this.catId, {
      order: this.order,
      idx: this.index || 0,
      round: (store.getProgress(this.catId).round || 0)
    })
  },

  /* ---------------- 交互 ---------------- */

  reveal (e) {
    if (this.data.empty || !this.data.scene) return
    const x = (e.detail && e.detail.x) || 0
    const y = (e.detail && e.detail.y) || 0
    const self = this
    const r = { id: Date.now(), x: x, y: y }
    this.setData({ ripples: this.data.ripples.concat([r]) })
    setTimeout(function () {
      self.setData({
        ripples: self.data.ripples.filter(function (it) { return it.id !== r.id })
      })
    }, 720)
    if (this.data.vibrate) {
      wx.vibrateShort({ type: 'light', fail: function () {} })
    }
    this._videoRetries = 0
    const media = this.data.scene.media
    const info = media ? resolveMedia(media) : null
    const kind = info ? info.kind : ''
    const src = info ? info.src : ''
    this.setData({
      answerSheet: true,
      videoReady: false,
      mediaKind: kind,
      videoSrc: src,
      videoState: '',
      videoErr: '',
      videoTip: media ? (src ? (kind === 'image' ? '示范图片 · 点击放大' : '动画准备中…') : '素材文件不见了 · 点这里重试') : ''
    })
    if (!media || !src) return
    if (kind === 'image') {
      // 图片不是原生组件，等抽屉滑到位后直接挂上即可
      const selfImg = this
      setTimeout(function () {
        if (selfImg.data.answerSheet) selfImg.setData({ videoReady: true })
      }, 220)
      return
    }
    // 先把抽屉滑到位（bottom 位移 340ms），再挂载原生 video，
    // 否则原生组件在动画/离屏状态下容易只显示黑块
    const self2 = this
    const tryPlay = function () {
      if (!self2.data.answerSheet || !self2.data.videoReady) return
      const ctx = wx.createVideoContext('answerVideo', self2)
      if (ctx && ctx.play) ctx.play()
    }
    setTimeout(function () {
      if (!self2.data.answerSheet) return
      self2.setData({ videoReady: true })
      setTimeout(tryPlay, 120)
      setTimeout(tryPlay, 700)
      setTimeout(tryPlay, 1500)
    }, 360)
  },

  onVideoMeta () {
    // 部分机型 autoplay 不生效，元数据就绪后再补一次 play
    const ctx = wx.createVideoContext('answerVideo', this)
    if (ctx && ctx.play) ctx.play()
  },

  onVideoPlay () {
    const tip = '示范动作 · 点击放大' + (this.data.videoErr ? ' · 曾报错 ' + this.data.videoErr : '')
    if (this.data.videoState !== 'playing' || this.data.videoTip !== tip) {
      this.setData({ videoState: 'playing', videoTip: tip })
    }
  },

  onVideoError (e) {
    const d = (e && e.detail) || {}
    console.warn('[video] 加载失败', JSON.stringify(d))
    const code = d.errCode !== undefined ? d.errCode : (d.errMsg || '')
    const self = this
    // 挂载瞬间偶发报错：自动重挂一次
    if ((this._videoRetries || 0) < 1) {
      this._videoRetries = 1
      this.setData({ videoReady: false })
      setTimeout(function () {
        if (!self.data.answerSheet) return
        self.setData({ videoReady: true })
        setTimeout(function () {
          const ctx = wx.createVideoContext('answerVideo', self)
          if (ctx && ctx.play) ctx.play()
        }, 200)
      }, 200)
    }
    this.setData({
      videoState: 'error',
      videoErr: String(code),
      videoTip: '动画没加载出来' + (code !== '' ? '（' + code + '）' : '') + ' · 点这里重试'
    })
  },

  retryVideo () {
    const self = this
    if (this.data.videoState === 'error' || !this.data.videoSrc) {
      // 直接重新解析/挂载一次，比反复 play() 更管用
      this._videoRetries = 0
      const media = this.data.scene && this.data.scene.media
      const info = media ? resolveMedia(media) : { kind: '', src: '' }
      const kind = info.kind
      const src = info.src
      const tip = src ? (kind === 'image' ? '示范图片 · 点击放大' : '动画准备中…') : '素材文件不见了 · 点这里重试'
      this.setData({ videoReady: false, mediaKind: kind, videoSrc: src, videoState: '', videoTip: tip, videoErr: '' })
      if (!src) {
        this.setData({ videoState: 'error', videoTip: '素材文件不见了 · 点这里重试' })
        return
      }
      setTimeout(function () {
        if (!self.data.answerSheet) return
        self.setData({ videoReady: true })
        if (kind !== 'video') return
        setTimeout(function () {
          const ctx = wx.createVideoContext('answerVideo', self)
          if (ctx && ctx.play) ctx.play()
        }, 150)
      }, 120)
      return
    }
    this.playFull()
  },

  closeAnswer () {
    this.setData({ answerSheet: false, videoReady: false, videoState: '', videoTip: '', videoErr: '', mediaKind: '' })
    const ctx = wx.createVideoContext('answerVideo', this)
    if (ctx && ctx.pause) ctx.pause()
  },

  // 点视频放大：走原生全屏播放器；点图片：走系统预览
  playFull () {
    if (this.data.mediaKind === 'image') {
      if (this.data.videoSrc) wx.previewImage({ urls: [this.data.videoSrc], current: this.data.videoSrc })
      return
    }
    const ctx = wx.createVideoContext('answerVideo', this)
    if (ctx && ctx.requestFullScreen) {
      ctx.requestFullScreen({ direction: 90 })
    }
  },

  noop () {},

  judge (e) {
    const ok = e.currentTarget.dataset.ok === '1'
    const scene = this.data.scene
    if (!scene) return
    store.recordAnswer(scene.id, ok)

    let streak = ok ? this.data.streak + 1 : 0
    let burst = false
    if (ok && (streak === 3 || streak === 5 || streak === 10)) {
      burst = true
      if (this.data.vibrate) wx.vibrateShort({ type: 'medium', fail: function () {} })
    }
    if (!ok && this.data.vibrate) {
      wx.vibrateShort({ type: 'heavy', fail: function () {} })
    }

    this.setData({
      streak: streak,
      bestStreak: Math.max(streak, this.data.bestStreak),
      burst: burst,
      answerSheet: false
    })
    if (burst) {
      const self = this
      setTimeout(function () { self.setData({ burst: false }) }, 1100)
    }

    const self = this
    setTimeout(function () { self.next() }, 320)
  },

  next () {
    if (this.data.empty || !this.order.length) return
    const self = this
    let idx = (this.index || 0) + 1
    if (idx >= this.order.length) {
      if (this.data.reviewMode) {
        this.setData({ reviewMode: false })
        wx.showToast({ title: '复习完成，已切回全部场景', icon: 'none' })
        this.loadCategory(this.catId)
        return
      }
      // 一轮走完：重新随机，保证下一轮不是同样的顺序
      this.order = this.order.slice()
      for (let i = this.order.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1))
        const t = this.order[i]
        this.order[i] = this.order[j]
        this.order[j] = t
      }
      idx = 0
      if (this.order.length > 1) {
        wx.showToast({ title: '一轮完成 · 顺序已重新随机', icon: 'none' })
      }
    }
    this.showIndex(idx)
    this.persist()
    setTimeout(function () { self.persist() }, 60)
  },

  openCatSheet () {
    this.setData({ catSheet: true })
  },

  closeCatSheet () {
    this.setData({ catSheet: false })
  },

  pickCat (e) {
    const id = e.currentTarget.dataset.id
    if (id === this.catId) {
      this.setData({ catSheet: false })
      return
    }
    this.persist()
    this.catId = id
    this.index = 0
    this.setData({ catSheet: false })
    this.loadCategory(id)
  },

  startReview () {
    const scenes = store.getScenes(this.catId).filter(function (s) {
      return store.getStatsOf(s.id).review
    })
    if (!scenes.length) {
      wx.showToast({ title: '没有待复习的场景', icon: 'none' })
      return
    }
    this.order = scenes.map(function (s) { return s.id })
    this.setData({
      catSheet: false,
      reviewMode: true,
      reviewCount: 0,
      total: this.order.length
    })
    this.showIndex(0)
    wx.showToast({ title: '只练待复习 · ' + scenes.length + ' 个', icon: 'none' })
  },

  goManage () {
    this.persist()
    wx.navigateTo({ url: '/pages/manage/manage?catId=' + this.catId })
  },

  goEdit () {
    if (!this.data.scene) return
    const id = this.data.scene.id
    wx.navigateTo({ url: '/pages/edit/edit?id=' + id + '&catId=' + this.catId })
  },

  goHome () {
    wx.navigateBack()
  },

  onShow () {
    // 从编辑页返回，答案可能已补充，重新渲染当前场景
    if (this.data.scene) {
      const fresh = store.getScene(this.data.scene.id)
      if (fresh) this.setData({ scene: fresh })
    }
  }
})
