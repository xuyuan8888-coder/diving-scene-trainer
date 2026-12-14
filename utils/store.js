/**
 * 数据层：本地 Storage 单机版
 * 所有页面只通过这里读写，将来要换云开发只需改这一层
 */
const seed = require('./seed')

const SEED_VERSION = 4

const KEY = {
  cat: 'dst_categories',
  scene: 'dst_scenes',
  prog: 'dst_progress',
  stats: 'dst_stats',
  settings: 'dst_settings'
}

function uid (prefix) {
  return prefix + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6)
}

function read (key, fallback) {
  try {
    const v = wx.getStorageSync(key)
    return (v === '' || v === null || v === undefined) ? fallback : v
  } catch (e) {
    return fallback
  }
}

function write (key, val) {
  try {
    wx.setStorageSync(key, val)
    return true
  } catch (e) {
    return false
  }
}

function init () {
  const cats = read(KEY.cat, null)
  if (!Array.isArray(cats) || !cats.length) {
    write(KEY.cat, seed.CATEGORIES.map(function (c, i) {
      return Object.assign({}, c, { order: i, builtin: true })
    }))
    write(KEY.scene, seed.SCENES)
    write(KEY.prog, {})
    write(KEY.stats, {})
    write(KEY.settings, { vibrate: true, guideSeen: false, seedVersion: SEED_VERSION })
    return true
  }
  // 迁移兜底：字段缺失补齐
  if (!read(KEY.prog, null)) write(KEY.prog, {})
  if (!read(KEY.stats, null)) write(KEY.stats, {})
  migrate()
  return false
}

function migrate () {
  const settings = read(KEY.settings, { vibrate: true, guideSeen: false })
  const from = settings.seedVersion || 1
  if (from >= SEED_VERSION) return

  // v2：下线「环境因素 / 紧急情况」两个分类
  if (from < 2) {
    const dropCats = ['c_env', 'c_emerg']
    const cats = getCategories().filter(function (c) { return dropCats.indexOf(c.id) === -1 })
    write(KEY.cat, cats)
    write(KEY.scene, getScenesAll().filter(function (s) { return dropCats.indexOf(s.catId) === -1 }))
  }

  // v2 / v3：为内置场景补入答案（只填空的，绝不动用户已写的内容）
  if (from < 3) fillAnswers()

  // v4：新增「技潜 / 洞潜手势」分类，并为内置场景挂上示范动画
  if (from < 4) {
    addTechCategory()
    fillMedia()
  }

  settings.seedVersion = SEED_VERSION
  write(KEY.settings, settings)
}

// 只在本地还没有这个分类时追加，避免重复
function addTechCategory () {
  const catId = 'c_tech'
  const cats = getCategories()
  if (cats.some(function (c) { return c.id === catId })) return
  const src = seed.CATEGORIES.filter(function (c) { return c.id === catId })[0]
  if (!src) return
  const maxOrder = cats.reduce(function (m, c) { return Math.max(m, c.order || 0) }, -1)
  write(KEY.cat, cats.concat([Object.assign({}, src, { order: maxOrder + 1, builtin: true })]))
  const exists = {}
  getScenesAll().forEach(function (s) { exists[s.id] = true })
  const add = seed.SCENES.filter(function (s) { return s.catId === catId && !exists[s.id] })
  if (add.length) write(KEY.scene, getScenesAll().concat(add))
}

// 给内置场景补示范动画（只补「从没有过这个字段」的老数据，用户主动解绑的保持空）
function fillMedia () {
  const seedMap = {}
  seed.SCENES.forEach(function (s) { seedMap[s.id] = s })
  const scenes = getScenesAll().map(function (s) {
    const src = seedMap[s.id]
    if (!src || !src.media) return s
    if (s.media !== undefined && s.media !== null) return s
    return Object.assign({}, s, { media: src.media })
  })
  write(KEY.scene, scenes)
}

// 把 seed 里新增的答案补进本地存储里还空着的内置场景
function fillAnswers () {
  const seedMap = {}
  seed.SCENES.forEach(function (s) { seedMap[s.id] = s })
  const scenes = getScenesAll().map(function (s) {
    const src = seedMap[s.id]
    if (!src || !src.answer) return s
    if (s.answer) return s
    return Object.assign({}, s, { answer: src.answer, draft: true })
  })
  write(KEY.scene, scenes)
}

/* ---------------- 分类 ---------------- */

function getCategories () {
  const list = read(KEY.cat, [])
  return list.slice().sort(function (a, b) { return (a.order || 0) - (b.order || 0) })
}

function getCategory (id) {
  return getCategories().filter(function (c) { return c.id === id })[0] || null
}

function saveCategories (list) {
  return write(KEY.cat, list)
}

function addCategory (data) {
  const list = getCategories()
  const cat = {
    id: uid('c'),
    name: data.name,
    emoji: data.emoji || '🐟',
    desc: data.desc || '',
    from: data.from,
    to: data.to,
    accent: data.accent,
    order: list.length,
    builtin: false
  }
  list.push(cat)
  write(KEY.cat, list)
  return cat
}

function updateCategory (id, patch) {
  const list = getCategories()
  list.forEach(function (c) {
    if (c.id === id) Object.assign(c, patch)
  })
  write(KEY.cat, list)
  return getCategory(id)
}

function deleteCategory (id) {
  const list = getCategories().filter(function (c) { return c.id !== id })
  write(KEY.cat, list)
  write(KEY.scene, getScenesAll().filter(function (s) { return s.catId !== id }))
  const prog = read(KEY.prog, {})
  delete prog[id]
  write(KEY.prog, prog)
  return true
}

/* ---------------- 场景 ---------------- */

function getScenesAll () {
  return read(KEY.scene, [])
}

function getScenes (catId) {
  return getScenesAll()
    .filter(function (s) { return s.catId === catId })
    .sort(function (a, b) { return (a.order || 0) - (b.order || 0) })
}

function getScene (id) {
  return getScenesAll().filter(function (s) { return s.id === id })[0] || null
}

function addScene (catId, title) {
  const list = getScenesAll()
  const same = list.filter(function (s) { return s.catId === catId })
  const scene = {
    id: uid('s'),
    catId: catId,
    title: title,
    answer: '',
    tips: [],
    order: same.length,
    builtin: false
  }
  list.push(scene)
  write(KEY.scene, list)
  return scene
}

function addScenes (catId, titles) {
  const list = getScenesAll()
  let order = list.filter(function (s) { return s.catId === catId }).length
  let added = 0
  titles.forEach(function (t) {
    const title = String(t || '').trim()
    if (!title) return
    list.push({
      id: uid('s'),
      catId: catId,
      title: title,
      answer: '',
      tips: [],
      order: order++,
      builtin: false
    })
    added++
  })
  write(KEY.scene, list)
  return added
}

function updateScene (id, patch) {
  const list = getScenesAll()
  list.forEach(function (s) {
    if (s.id === id) Object.assign(s, patch)
  })
  write(KEY.scene, list)
  return getScene(id)
}

function deleteScene (id) {
  write(KEY.scene, getScenesAll().filter(function (s) { return s.id !== id }))
  const stats = read(KEY.stats, {})
  delete stats[id]
  write(KEY.stats, stats)
  return true
}

/* ---------------- 进度 / 统计 ---------------- */

function getProgress (catId) {
  const all = read(KEY.prog, {})
  return all[catId] || { order: [], idx: 0, round: 0 }
}

function saveProgress (catId, prog) {
  const all = read(KEY.prog, {})
  all[catId] = prog
  write(KEY.prog, all)
}

function getStats () {
  return read(KEY.stats, {})
}

function getStatsOf (sceneId) {
  return getStats()[sceneId] || { c: 0, w: 0, review: false }
}

function recordAnswer (sceneId, ok) {
  const all = getStats()
  const cur = all[sceneId] || { c: 0, w: 0, review: false }
  if (ok) {
    cur.c += 1
    cur.review = false
  } else {
    cur.w += 1
    cur.review = true
  }
  cur.last = Date.now()
  all[sceneId] = cur
  write(KEY.stats, all)
  return cur
}

function catSummary (catId) {
  const scenes = getScenes(catId)
  const stats = getStats()
  let done = 0
  let review = 0
  let c = 0
  let w = 0
  scenes.forEach(function (s) {
    const st = stats[s.id]
    if (!st) return
    done++
    if (st.review) review++
    c += st.c || 0
    w += st.w || 0
  })
  const acc = (c + w) > 0 ? Math.round(c * 100 / (c + w)) : 0
  return { total: scenes.length, done: done, review: review, c: c, w: w, acc: acc }
}

function resetCatStats (catId) {
  const ids = getScenes(catId).map(function (s) { return s.id })
  const stats = getStats()
  ids.forEach(function (id) { delete stats[id] })
  write(KEY.stats, stats)
  saveProgress(catId, { order: [], idx: 0, round: 0 })
  return true
}

/* ---------------- 设置 ---------------- */

function getSettings () {
  return read(KEY.settings, { vibrate: true, guideSeen: false })
}

function setSettings (patch) {
  const s = Object.assign(getSettings(), patch)
  write(KEY.settings, s)
  return s
}

/* ---------------- 备份 ---------------- */

function exportAll () {
  return JSON.stringify({
    v: 1,
    exportedAt: new Date().toISOString(),
    categories: getCategories(),
    scenes: getScenesAll(),
    stats: getStats(),
    progress: read(KEY.prog, {})
  }, null, 2)
}

function importAll (json) {
  let data
  try {
    data = JSON.parse(json)
  } catch (e) {
    return { ok: false, msg: 'JSON 解析失败，请检查格式' }
  }
  if (!data || !Array.isArray(data.categories) || !Array.isArray(data.scenes)) {
    return { ok: false, msg: '缺少 categories 或 scenes 字段' }
  }
  write(KEY.cat, data.categories)
  write(KEY.scene, data.scenes)
  write(KEY.stats, data.stats || {})
  write(KEY.prog, data.progress || {})
  return { ok: true, msg: '已恢复 ' + data.categories.length + ' 个分类 / ' + data.scenes.length + ' 个场景' }
}

module.exports = {
  init: init,
  getCategories: getCategories,
  getCategory: getCategory,
  addCategory: addCategory,
  updateCategory: updateCategory,
  deleteCategory: deleteCategory,
  saveCategories: saveCategories,
  getScenes: getScenes,
  getScenesAll: getScenesAll,
  getScene: getScene,
  addScene: addScene,
  addScenes: addScenes,
  updateScene: updateScene,
  deleteScene: deleteScene,
  getProgress: getProgress,
  saveProgress: saveProgress,
  getStats: getStats,
  getStatsOf: getStatsOf,
  recordAnswer: recordAnswer,
  catSummary: catSummary,
  resetCatStats: resetCatStats,
  getSettings: getSettings,
  setSettings: setSettings,
  exportAll: exportAll,
  importAll: importAll
}
