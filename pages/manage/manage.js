const store = require('../../utils/store')
const system = require('../../utils/system')

Page({
  data: {
    navH: 44,
    safeBottom: 0,
    cats: [],
    catId: '',
    catName: '',
    scenes: [],
    input: '',
    bulkOpen: false,
    bulkText: '',
    importOpen: false,
    importText: '',
    bubbles: []
  },

  onLoad (options) {
    const nav = system.getNav()
    this.setData({
      navH: nav.navH,
      safeBottom: nav.safeBottom,
      bubbles: system.makeBubbles(10, 5)
    })
    this.pendingCatId = options.catId || ''
    this.reload()
  },

  onShow () {
    this.reload()
  },

  reload () {
    const cats = store.getCategories().map(function (c) {
      const list = store.getScenes(c.id)
      return {
        id: c.id,
        name: c.name,
        emoji: c.emoji,
        from: c.from,
        to: c.to,
        accent: c.accent,
        count: list.length
      }
    })
    let catId = this.data.catId || this.pendingCatId
    if (!cats.some(function (c) { return c.id === catId })) {
      catId = cats.length ? cats[0].id : ''
    }
    const cat = cats.filter(function (c) { return c.id === catId })[0]
    const scenes = catId ? store.getScenes(catId).map(function (s, i) {
      return {
        id: s.id,
        title: s.title,
        index: i + 1,
        hasAnswer: !!s.answer,
        hasMedia: !!s.media,
        draft: !!s.draft,
        tipCount: (s.tips || []).length
      }
    }) : []
    this.setData({
      cats: cats,
      catId: catId,
      catName: cat ? cat.name : '',
      scenes: scenes
    })
  },

  pickCat (e) {
    this.setData({ catId: e.currentTarget.dataset.id })
    this.reload()
  },

  onInput (e) {
    this.setData({ input: e.detail.value })
  },

  addOne () {
    const title = String(this.data.input || '').trim()
    if (!title) {
      wx.showToast({ title: '先输入场景名', icon: 'none' })
      return
    }
    if (!this.data.catId) {
      wx.showToast({ title: '先建一个分类', icon: 'none' })
      return
    }
    const dup = this.data.scenes.some(function (s) { return s.title === title })
    if (dup) {
      wx.showToast({ title: '这个场景已经有了', icon: 'none' })
      return
    }
    store.addScene(this.data.catId, title)
    this.setData({ input: '' })
    this.reload()
    wx.vibrateShort({ type: 'light', fail: function () {} })
  },

  editScene (e) {
    const id = e.currentTarget.dataset.id
    wx.navigateTo({ url: '/pages/edit/edit?id=' + id + '&catId=' + this.data.catId })
  },

  deleteScene (e) {
    const id = e.currentTarget.dataset.id
    const title = e.currentTarget.dataset.title
    const self = this
    wx.showModal({
      title: '删除场景',
      content: '确定删除「' + title + '」？删除后无法恢复。',
      confirmText: '删除',
      confirmColor: '#E5484D',
      success: function (res) {
        if (!res.confirm) return
        store.deleteScene(id)
        self.reload()
        wx.showToast({ title: '已删除', icon: 'none' })
      }
    })
  },

  /* -------- 批量 -------- */

  openBulk () {
    this.setData({ bulkOpen: true, bulkText: '' })
  },
  closeBulk () {
    this.setData({ bulkOpen: false })
  },
  onBulkInput (e) {
    this.setData({ bulkText: e.detail.value })
  },
  saveBulk () {
    const lines = String(this.data.bulkText || '').split(/\n|\\n/).filter(function (t) { return t.trim() })
    if (!lines.length) {
      wx.showToast({ title: '一行一条，先粘进来', icon: 'none' })
      return
    }
    const n = store.addScenes(this.data.catId, lines)
    this.setData({ bulkOpen: false })
    this.reload()
    wx.showToast({ title: '已添加 ' + n + ' 条', icon: 'none' })
  },

  /* -------- 备份 -------- */

  exportData () {
    const json = store.exportAll()
    wx.setClipboardData({
      data: json,
      success: function () {
        wx.showModal({
          title: '已复制到剪贴板',
          content: '全部内容（' + JSON.parse(json).scenes.length + ' 条场景）已复制成 JSON，粘贴到备忘录或发给自己保存即可。',
          showCancel: false
        })
      }
    })
  },

  openImport () {
    this.setData({ importOpen: true, importText: '' })
  },
  closeImport () {
    this.setData({ importOpen: false })
  },
  onImportInput (e) {
    this.setData({ importText: e.detail.value })
  },
  doImport () {
    const self = this
    const res = store.importAll(this.data.importText)
    if (!res.ok) {
      wx.showModal({ title: '导入失败', content: res.msg, showCancel: false })
      return
    }
    this.setData({ importOpen: false })
    this.reload()
    wx.showModal({ title: '导入完成', content: res.msg, showCancel: false })
  },

  readClipboard () {
    const self = this
    wx.getClipboardData({
      success: function (res) {
        self.setData({ importText: res.data || '' })
      }
    })
  },

  goCategory () {
    wx.navigateTo({ url: '/pages/category/category' })
  },

  goTrain () {
    wx.navigateBack()
  },

  noop () {}
})
