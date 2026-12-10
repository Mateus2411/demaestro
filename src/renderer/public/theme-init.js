(function () {
  var PRESETS = ['light', 'dark', 'nord', 'solarized', 'contrast', 'custom']
  var THEMES = ['light', 'dark']
  var HEX = /^#[0-9a-f]{6}$/i
  var raw
  try {
    raw = localStorage.getItem('demaestro.theme')
  } catch (error) {
    return
  }
  if (!raw) return
  var cached
  try {
    cached = JSON.parse(raw)
  } catch (error) {
    return
  }
  if (!cached || typeof cached !== 'object') return
  if (PRESETS.indexOf(cached.preset) === -1) return
  if (THEMES.indexOf(cached.theme) === -1) return
  if (typeof cached.accent !== 'string' || !HEX.test(cached.accent)) return
  var custom = cached.custom
  if (cached.preset === 'custom') {
    if (!custom || typeof custom !== 'object') return
    if (custom.base !== 'light' && custom.base !== 'dark') return
    var customKeys = ['bgCanvas', 'surface', 'text', 'textSecondary', 'border']
    for (var index = 0; index < customKeys.length; index += 1) {
      if (typeof custom[customKeys[index]] !== 'string' || !HEX.test(custom[customKeys[index]])) return
    }
  }
  var theme = cached.theme
  if (cached.followSystem === true) {
    theme = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  }
  var root = document.documentElement
  root.dataset.theme = theme
  root.dataset.preset = cached.preset
  root.style.setProperty('--accent', cached.accent)
  if (cached.preset === 'custom') {
    root.style.setProperty('--bg-canvas', custom.bgCanvas)
    root.style.setProperty('--surface', custom.surface)
    root.style.setProperty('--text', custom.text)
    root.style.setProperty('--text-secondary', custom.textSecondary)
    root.style.setProperty('--border', custom.border)
  }
})()
