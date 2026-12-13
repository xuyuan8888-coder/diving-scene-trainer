const store = require('../../utils/store')
const system = require('../../utils/system')

const THEMES = [
  { name: '深海蓝', from: '#0A2A55', to: '#1B63B8', accent: '#63C7FF' },
  { name: '翡翠绿', from: '#04302F', to: '#0C7A73', accent: '#5FE3C8' },
  { name: '紫罗兰', from: '#241046', to: '#5B2C86', accent: '#C89BFF' },
  { name: '熔金', from: '#3A1A05', to: '#9A5A12', accent: '#FFC46B' },
  { name: '珊瑚', from: '#3A0A12', to: '#A81F2E', accent: '#FF8A8A' },
  { name: '极夜', from: '#10202E', to: '#2C4A63', accent: '#9FD3E8' }
]

Page({
  data: {
    navH: 44,
    safeBottom: 0,
    cats: [],
    themes: THEMES,
    emojis: ['🤙', '🫧', '🧭', '⚡', '🌊', '🆘', '🐟', '🦈', '🧜', '🏝️', '⚓️', '🎯', '📘', '🪸'],
    editOpen: false,
    form: { id: '', name: '', emoji: '🐟', themeIndex: 0 },
    bubbles: []
  },

  onLoad () {
    const nav = system.getNav()
    this.setData({
      navH: nav.navH,
      safeBottom: nav.safeBottom,
      bubbles: system.makeBubbles(10, 11)
    })
  },

  onShow () {
    this.reload()
  },

  reload () {
    const cats = store.getCategories().map(function (c) {
      return {
        id: c.id,
        name: c.name,
        emoji: c.emoji,
        desc: c.desc,
        from: c.from,
        to: c.to,
        accent: c.accent,
        count: store.getScenes(c.id).length
      }
    })
    this.setData({ cats: cats })
  },

  openAdd () {
    this.setData({
      editOpen: true,
      form: { id: '', name: '', emoji: '🐟', themeIndex: 0 }
    })
  },

  openEdit (e) {
    const id = e.currentTarget.dataset.id
    const cat = store.getCategory(id)
    if (!cat) return
    let themeIndex = THEMES.findIndex(function (t) { return t.from === cat.from })
    if (themeIndex < 0) themeIndex = 0
    this.setData({
      editOpen: true,
      form: { id: id, name: cat.name, emoji: cat.emoji, themeIndex: themeIndex }
    })
  },

  closeEdit () {
    this.setData({ editOpen: false })
  },

  onName (e) {
    this.setData({ 'form.name': e.detail.value })
  },

  pickEmoji (e) {
    this.setData({ 'form.emoji': e.currentTarget.dataset.emoji })
  },

  pickTheme (e) {
    this.setData({ 'form.themeIndex': Number(e.currentTarget.dataset.i) })
  },

  save () {
    const f = this.data.form
    const name = String(f.name || '').trim()
    if (!name) {
      wx.showToast({ title: '给分类起个名字', icon: 'none' })
      return
    }
    const t = THEMES[f.themeIndex] || THEMES[0]
    const dup = this.data.cats.some(function (c) { return c.name === name && c.id !== f.id })
    if (dup) {
      wx.showToast({ title: '分类名重复了', icon: 'none' })
      return
    }
    if (f.id) {
      store.updateCategory(f.id, {
        name: name,
        emoji: f.emoji,
        from: t.from,
        to: t.to,
        accent: t.accent
      })
    } else {
      store.addCategory({
        name: name,
        emoji: f.emoji,
        desc: '自定义分类',
        from: t.from,
        to: t.to,
        accent: t.accent
      })
    }
    this.setData({ editOpen: false })
    this.reload()
    wx.showToast({ title: f.id ? '已保存' : '已添加', icon: 'none' })
  },

  remove (e) {
    const id = e.currentTarget.dataset.id
    const cat = this.data.cats.filter(function (c) { return c.id === id })[0]
    if (!cat) return
    const self = this
    wx.showModal({
      title: '删除分类',
      content: '「' + cat.name + '」下还有 ' + cat.count + ' 个场景，会一起删除，确定吗？',
      confirmText: '一起删除',
      confirmColor: '#E5484D',
      success: function (res) {
        if (!res.confirm) return
        store.deleteCategory(id)
        self.reload()
        wx.showToast({ title: '已删除', icon: 'none' })
      }
    })
  },

  goBack () {
    wx.navigateBack()
  },

  noop () {}
})
