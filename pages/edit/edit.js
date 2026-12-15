const store = require('../../utils/store')
const system = require('../../utils/system')
const seed = require('../../utils/seed')

const VIDEO_LABELS = ['不绑定动画'].concat(seed.VIDEO_SLUGS)
const VIDEO_EXT = ['mp4', 'mov', 'm4v', '3gp', 'webm']
const IMAGE_EXT = ['jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp']
const MAX_LOCAL_BYTES = 40 * 1024 * 1024

function rootPath () {
  return (wx.env && wx.env.USER_DATA_PATH) || 'wxfile://usr'
}

function extOf (p) {
  const m = String(p || '').match(/\.([a-zA-Z0-9]+)(?:\?.*)?$/)
  return m ? m[1].toLowerCase() : ''
}

function isLocal (media) {
  return typeof media === 'string' && media.indexOf('local:') === 0
}

function describe (media) {
  if (!media) {
    return { kind: '', label: '不绑定（只显示文字答案）', preview: '', pickerText: '不绑定动画' }
  }
  if (isLocal(media)) {
    const name = media.slice(6)
    const ext = extOf(name)
    const kind = VIDEO_EXT.indexOf(ext) > -1 ? 'video' : 'image'
    return {
      kind: kind,
      label: '本机' + (kind === 'video' ? '视频' : '图片') + ' · ' + name,
      preview: rootPath() + '/' + name,
      pickerText: '改用内置动画…'
    }
  }
  return { kind: 'builtin', label: '内置动画 · ' + media, preview: '', pickerText: '内置动画 · ' + media }
}

Page({
  data: {
    navH: 44,
    safeBottom: 0,
    isNew: true,
    id: '',
    catId: '',
    catName: '',
    title: '',
    answer: '',
    tipsText: '',
    answerLen: 0,
    videoLabels: VIDEO_LABELS,
    videoIdx: 0,
    pickerText: '不绑定动画',
    media: '',
    mediaKind: '',
    mediaLabel: '不绑定（只显示文字答案）',
    mediaPreview: ''
  },

  onLoad (options) {
    const nav = system.getNav()
    this.setData({ navH: nav.navH, safeBottom: nav.safeBottom })

    const id = options.id || ''
    const catId = options.catId || ''
    if (id) {
      const s = store.getScene(id)
      if (s) {
        const cat = store.getCategory(s.catId)
        const media = s.media || ''
        const builtinIdx = media && !isLocal(media) ? Math.max(0, seed.VIDEO_SLUGS.indexOf(media) + 1) : 0
        const d = describe(media)
        this._origMedia = media
        this.setData({
          isNew: false,
          id: s.id,
          catId: s.catId,
          catName: cat ? cat.name : '',
          title: s.title,
          answer: s.answer || '',
          media: media,
          mediaKind: d.kind,
          mediaLabel: d.label,
          mediaPreview: d.preview,
          pickerText: d.pickerText,
          videoIdx: builtinIdx,
          tipsText: (s.tips || []).join('\n'),
          answerLen: (s.answer || '').length
        })
        return
      }
    }
    this._origMedia = ''
    const cat = store.getCategory(catId)
    this.setData({ isNew: true, catId: catId, catName: cat ? cat.name : '' })
  },

  // 清理「已选但未保存」的本地素材，避免换/清后留下孤儿文件
  dropUnsavedLocal (media) {
    if (!isLocal(media) || media === this._origMedia) return
    try {
      wx.getFileSystemManager().unlinkSync(rootPath() + '/' + media.slice(6))
    } catch (e) {}
  },

  applyMedia (media, builtinIdx) {
    this.dropUnsavedLocal(this.data.media)
    const d = describe(media)
    this.setData({
      media: media,
      mediaKind: d.kind,
      mediaLabel: d.label,
      mediaPreview: d.preview,
      pickerText: d.pickerText,
      videoIdx: builtinIdx
    })
  },

  onVideo (e) {
    const i = Number(e.detail.value) || 0
    const slug = i > 0 ? (seed.VIDEO_SLUGS[i - 1] || '') : ''
    this.applyMedia(slug, i)
  },

  chooseImage () {
    this.chooseLocal('image')
  },

  chooseVideo () {
    this.chooseLocal('video')
  },

  chooseLocal (kind) {
    const self = this
    wx.chooseMedia({
      count: 1,
      mediaType: [kind],
      sourceType: ['album', 'camera'],
      sizeType: ['compressed'],
      maxDuration: 15,
      success: function (res) {
        const f = res && res.tempFiles && res.tempFiles[0]
        if (!f || !f.tempFilePath) return
        if (f.size && f.size > MAX_LOCAL_BYTES) {
          wx.showToast({ title: '素材超过 40MB，请剪短或压缩后再选', icon: 'none', duration: 2500 })
          return
        }
        const temp = f.tempFilePath
        let ext = extOf(temp)
        if (kind === 'video' && VIDEO_EXT.indexOf(ext) === -1) ext = 'mp4'
        if (kind === 'image' && IMAGE_EXT.indexOf(ext) === -1) ext = 'jpg'
        const name = 'm_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6) + '.' + ext
        const dest = rootPath() + '/' + name
        try {
          wx.getFileSystemManager().copyFileSync(temp, dest)
        } catch (err) {
          console.warn('[media] 保存本地素材失败', err)
          wx.showToast({ title: '素材保存失败，请重试', icon: 'none' })
          return
        }
        self.applyMedia('local:' + name, 0)
        wx.showToast({ title: '已选好，记得点保存', icon: 'none' })
      },
      fail: function (err) {
        if (err && String(err.errMsg || '').indexOf('cancel') > -1) return
        console.warn('[media] 选择素材失败', err)
        wx.showToast({ title: '选素材失败，请重试', icon: 'none' })
      }
    })
  },

  clearMedia () {
    this.applyMedia('', 0)
  },

  onTitle (e) {
    this.setData({ title: e.detail.value })
  },

  onAnswer (e) {
    this.setData({ answer: e.detail.value, answerLen: e.detail.value.length })
  },

  onTips (e) {
    this.setData({ tipsText: e.detail.value })
  },

  save () {
    const title = String(this.data.title || '').trim()
    if (!title) {
      wx.showToast({ title: '场景名不能为空', icon: 'none' })
      return
    }
    const answer = String(this.data.answer || '').trim()
    const tips = String(this.data.tipsText || '')
      .split('\n')
      .map(function (t) { return t.trim() })
      .filter(function (t) { return t })

    if (this.data.isNew) {
      if (!this.data.catId) {
        wx.showToast({ title: '缺少分类', icon: 'none' })
        return
      }
      const s = store.addScene(this.data.catId, title)
      store.updateScene(s.id, { answer: answer, tips: tips, media: this.data.media || '' })
    } else {
      store.updateScene(this.data.id, {
        title: title,
        answer: answer,
        tips: tips,
        media: this.data.media || '',
        draft: false
      })
    }
    // 被替换/清除掉的旧本地素材，保存成功后删文件
    const old = this._origMedia
    if (isLocal(old) && old !== this.data.media) {
      try {
        wx.getFileSystemManager().unlinkSync(rootPath() + '/' + old.slice(6))
      } catch (e) {}
    }
    this._origMedia = this.data.media
    wx.showToast({ title: '已保存', icon: 'success' })
    setTimeout(function () { wx.navigateBack() }, 420)
  },

  remove () {
    if (this.data.isNew) return
    const self = this
    wx.showModal({
      title: '删除场景',
      content: '确定删除「' + this.data.title + '」？',
      confirmText: '删除',
      confirmColor: '#E5484D',
      success: function (res) {
        if (!res.confirm) return
        const media = self.data.media
        store.deleteScene(self.data.id)
        if (isLocal(media)) {
          try {
            wx.getFileSystemManager().unlinkSync(rootPath() + '/' + media.slice(6))
          } catch (e) {}
        }
        wx.navigateBack()
      }
    })
  },

  goBack () {
    // 未保存的本地素材不留在手机上
    this.dropUnsavedLocal(this.data.media)
    wx.navigateBack()
  },

  noop () {}
})
