const store = require('../../utils/store')
const system = require('../../utils/system')
const seed = require('../../utils/seed')

const VIDEO_LABELS = ['不绑定动画'].concat(seed.VIDEO_SLUGS)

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
    media: ''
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
        const vi = s.media ? Math.max(0, seed.VIDEO_SLUGS.indexOf(s.media) + 1) : 0
        this.setData({
          isNew: false,
          id: s.id,
          catId: s.catId,
          catName: cat ? cat.name : '',
          title: s.title,
          answer: s.answer || '',
          media: s.media || '',
          videoIdx: vi,
          tipsText: (s.tips || []).join('\n'),
          answerLen: (s.answer || '').length
        })
        return
      }
    }
    const cat = store.getCategory(catId)
    this.setData({ isNew: true, catId: catId, catName: cat ? cat.name : '' })
  },

  onVideo (e) {
    const i = Number(e.detail.value) || 0
    this.setData({
      videoIdx: i,
      media: i > 0 ? (seed.VIDEO_SLUGS[i - 1] || '') : ''
    })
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
    wx.showToast({ title: '已保存', icon: 'success' })
    const self = this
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
        store.deleteScene(self.data.id)
        wx.navigateBack()
      }
    })
  },

  goBack () {
    wx.navigateBack()
  },

  noop () {}
})
