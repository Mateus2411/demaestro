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
  var theme = cached.theme
  if (cached.followSystem === true) {
    theme = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  }
  var root = document.documentElement
  root.dataset.theme = theme
  root.dataset.preset = cached.preset
  root.style.setProperty('--accent', cached.accent)
})()
