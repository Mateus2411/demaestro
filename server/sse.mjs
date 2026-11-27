export function createHub() {
  const accounts = new Map()
  const heartbeats = new Map()

  function attachHeartbeat(res) {
    if (heartbeats.has(res)) return
    const iv = setInterval(() => {
      try {
        res.write('event: heartbeat\ndata: {}\n\n')
      } catch {
        // ignore
      }
    }, 15000)
    heartbeats.set(res, iv)
  }

  function subscribe(accountKey, res) {
    const key = String(accountKey)
    if (!accounts.has(key)) accounts.set(key, new Set())
    accounts.get(key).add(res)
    attachHeartbeat(res)
    const onClose = () => unsubscribe(key, res)
    try { res.on?.('close', onClose) } catch { /* ignore */ }
    const unsub = () => unsubscribe(key, res)
    return unsub
  }

  function unsubscribe(...args) {
    let accountKey
    let res
    if (args.length === 1) {
      res = args[0]
      for (const [k, set] of accounts) {
        if (set.has(res)) { accountKey = k; break }
      }
    } else {
      accountKey = args[0] != null ? String(args[0]) : undefined
      res = args[1]
    }
    if (accountKey != null && accounts.has(accountKey)) {
      const set = accounts.get(accountKey)
      set.delete(res)
      if (set.size === 0) accounts.delete(accountKey)
    } else {
      for (const set of accounts.values()) set.delete(res)
    }
    const iv = heartbeats.get(res)
    if (iv) {
      clearInterval(iv)
      heartbeats.delete(res)
    }
  }

  function publish(accountKey, event, data) {
    const set = accounts.get(String(accountKey))
    if (!set) return
    const frame = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`
    for (const res of [...set]) {
      try {
        res.write(frame)
      } catch {
        unsubscribe(accountKey, res)
      }
    }
  }

  function closeAll() {
    for (const [key, set] of [...accounts]) {
      for (const res of [...set]) {
        try { res.end?.() } catch { /* ignore */ }
        unsubscribe(key, res)
      }
    }
    accounts.clear()
    for (const iv of heartbeats.values()) clearInterval(iv)
    heartbeats.clear()
  }

  return { subscribe, unsubscribe, publish, closeAll }
}