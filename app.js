const store = require('./utils/store')
const system = require('./utils/system')

App({
  globalData: {
    nav: null
  },
  onLaunch () {
    this.globalData.nav = system.getNav()
    const seeded = store.init()
    if (seeded) {
      console.log('[diving] 首次启动，已写入内置场景数据')
    }
  }
})
