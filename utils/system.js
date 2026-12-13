/**
 * 屏幕适配：自定义导航栏高度、底部安全区、气泡装饰参数
 */

function getWinInfo () {
  try {
    if (wx.getWindowInfo) return wx.getWindowInfo()
  } catch (e) {}
  try {
    return wx.getSystemInfoSync()
  } catch (e) {
    return { statusBarHeight: 20, screenHeight: 812, screenWidth: 375, safeArea: null }
  }
}

function getNav () {
  const info = getWinInfo()
  const statusBarHeight = info.statusBarHeight || 20
  let navH = statusBarHeight + 44
  try {
    const rect = wx.getMenuButtonBoundingClientRect()
    if (rect && rect.height) {
      navH = rect.bottom + (rect.top - statusBarHeight)
    }
  } catch (e) {}
  const safeBottom = info.safeArea ? Math.max(0, (info.screenHeight || 0) - info.safeArea.bottom) : 0
  return {
    statusBarHeight: statusBarHeight,
    navH: Math.round(navH),
    safeBottom: safeBottom,
    width: info.screenWidth || 375,
    height: info.screenHeight || 812
  }
}

function makeBubbles (n, seedNum) {
  const s = seedNum || 1
  const out = []
  for (let i = 0; i < n; i++) {
    const r = function (k) {
      const x = Math.sin((i + 1) * (k + 1) * s) * 10000
      return x - Math.floor(x)
    }
    out.push({
      id: i,
      left: Math.round(r(1) * 92) + 2,
      size: 6 + Math.round(r(2) * 26),
      delay: (r(3) * 9).toFixed(2),
      dur: (7 + r(4) * 9).toFixed(2),
      opacity: (0.06 + r(5) * 0.22).toFixed(2),
      drift: Math.round((r(6) - 0.5) * 40)
    })
  }
  return out
}

module.exports = {
  getNav: getNav,
  makeBubbles: makeBubbles
}
