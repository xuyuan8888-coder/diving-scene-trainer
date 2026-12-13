const store = require('../../utils/store')
const system = require('../../utils/system')

/**
 * ↓↓↓ 备案通过后要改这里 ↓↓↓
 * icp：填通信管理局下发的备案号，例如 '粤ICP备2026xxxxxx号-1X'
 * 留空时页面显示「备案办理中」，上线前请务必填写（平台要求在小程序内公示备案号）
 * contact：反馈邮箱或微信号，留空则隐藏「问题反馈」入口
 */
const CONFIG = {
  version: '1.0.0',
  icp: '',
  contact: ''
}

Page({
  data: {
    navH: 44,
    safeBottom: 0,
    bubbles: [],
    version: CONFIG.version,
    icp: CONFIG.icp,
    contact: CONFIG.contact,
    catCount: 0,
    sceneCount: 0,
    draftCount: 0
  },

  onLoad () {
    const nav = system.getNav()
    const cats = store.getCategories()
    const scenes = store.getScenesAll()
    this.setData({
      navH: nav.navH,
      safeBottom: nav.safeBottom,
      bubbles: system.makeBubbles(9, 21),
      catCount: cats.length,
      sceneCount: scenes.length,
      draftCount: scenes.filter(function (s) { return s.draft }).length
    })
  },

  goBack () {
    wx.navigateBack()
  },

  copyContact () {
    if (!this.data.contact) return
    wx.setClipboardData({ data: this.data.contact })
  }
})
