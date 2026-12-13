const store = require('../../utils/store')
const system = require('../../utils/system')

Page({
  data: {
    navH: 44,
    safeBottom: 0,
    list: [],
    bubbles: [],
    totalScenes: 0,
    totalDone: 0
  },

  onLoad () {
    const nav = system.getNav()
    this.setData({
      navH: nav.navH,
      safeBottom: nav.safeBottom,
      bubbles: system.makeBubbles(14, 3)
    })
  },

  onShow () {
    this.refresh()
  },

  refresh () {
    const cats = store.getCategories()
    let totalScenes = 0
    let totalDone = 0
    const list = cats.map(function (c) {
      const s = store.catSummary(c.id)
      totalScenes += s.total
      totalDone += s.done
      return {
        id: c.id,
        name: c.name,
        emoji: c.emoji,
        desc: c.desc,
        from: c.from,
        to: c.to,
        accent: c.accent,
        total: s.total,
        done: s.done,
        review: s.review,
        acc: s.acc,
        pct: s.total ? Math.round(s.done * 100 / s.total) : 0
      }
    })
    this.setData({ list: list, totalScenes: totalScenes, totalDone: totalDone })
  },

  openCategory (e) {
    const id = e.currentTarget.dataset.id
    const cat = this.data.list.filter(function (c) { return c.id === id })[0]
    if (!cat) return
    if (!cat.total) {
      wx.showModal({
        title: '这个分类还没有场景',
        content: '先去「内容管理」里添加几个场景，再回来训练。',
        confirmText: '去添加',
        cancelText: '知道了',
        success: function (res) {
          if (res.confirm) wx.navigateTo({ url: '/pages/manage/manage?catId=' + id })
        }
      })
      return
    }
    wx.navigateTo({ url: '/pages/train/train?catId=' + id })
  },

  goManage () {
    wx.navigateTo({ url: '/pages/manage/manage' })
  },

  goAbout () {
    wx.navigateTo({ url: '/pages/about/about' })
  },

  showDisclaimer () {
    wx.showModal({
      title: '使用说明',
      content: '看到大字提示后，先自己做出动作或说出方案，再点屏幕对照参考说明，自己判断对错。拿不准的标「要复习」，之后专练复习池。\n\n本工具仅用于陆地认知复习，不能替代正式潜水课程、教练指导和开放水域实操。任何水下操作请以你所受训练的课程标准与教练指令为准。',
      showCancel: false,
      confirmText: '我明白'
    })
  }
})
