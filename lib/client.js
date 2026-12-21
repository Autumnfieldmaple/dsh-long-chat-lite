/**
 * dsh-long-chat-lite — conservative offscreen-history governor.
 *
 * Stable contract used:
 *   - DSH chat rows carry data-chat-flow-key and data-chat-turn.
 *   - Visible/live rows are never given our marker.
 *
 * This bundle does not replace slots/components, import another plugin, patch
 * a prototype, or mutate React-owned state. It only adds one namespaced
 * attribute and one custom property to measured, inactive offscreen rows.
 */
window.__ModuleLoader__.load({
  id: 'dsh-long-chat-lite',
  factory: () => {
    'use strict'

    const module = { exports: {} }
    const VERSION = '0.1.0'
    const BOOT_GLOBAL = '__DSH_LONG_CHAT_LITE__'
    const API_GLOBAL = '__dshLongChatLite'
    const STYLE_ID = 'dsh-long-chat-lite-style'
    const ROW_SELECTOR = '[data-chat-flow-key]'
    const SLEEP_ATTRIBUTE = 'data-dsh-long-chat-lite'
    const SLEEP_VALUE = 'sleep'
    const HEIGHT_PROPERTY = '--dsh-long-chat-lite-height'
    const DEFAULT_HEIGHT = 96
    const DEFAULTS = Object.freeze({ enabled: true, wakeMarginPx: 800, quietMs: 700, debug: false })

    function clampNumber(value, fallback, min, max) {
      return typeof value === 'number' && Number.isFinite(value)
        ? Math.min(max, Math.max(min, value))
        : fallback
    }

    function normalizeConfig(raw) {
      const input = raw !== null && typeof raw === 'object' ? raw : {}
      return {
        enabled: typeof input.enabled === 'boolean' ? input.enabled : DEFAULTS.enabled,
        wakeMarginPx: Math.round(clampNumber(input.wakeMarginPx, DEFAULTS.wakeMarginPx, 0, 5000)),
        quietMs: Math.round(clampNumber(input.quietMs, DEFAULTS.quietMs, 0, 10000)),
        debug: input.debug === true,
      }
    }

    /** Bound text is px; keep sub-pixel sizes, reject nonsense. */
    function formatHeight(value) {
      return `${Number.isFinite(value) && value > 0 ? Math.round(value * 1000) / 1000 : DEFAULT_HEIGHT}px`
    }

    /** Return the declarations that can change line wrapping or glyph heights. */
    function typographySignature(styleText) {
      if (typeof styleText !== 'string' || styleText === '') return ''
      const found = []
      const pattern = /(?:^|;)\s*((?:--dsh-(?:content-font-size|code-font-size|terminal-font-size|font-family-[\w-]+))|font-size|line-height|letter-spacing|zoom)\s*:\s*([^;]*)/giu
      for (const match of styleText.matchAll(pattern)) found.push(`${match[1].toLowerCase()}:${match[2].trim()}`)
      return found.sort().join(';')
    }

    function isTopLevelRow(row) {
      return row.isConnected && row.parentElement !== null
        && row.parentElement.closest(ROW_SELECTOR) === null
    }

    function rowCollection(document) {
      const result = []
      for (const row of document.querySelectorAll(ROW_SELECTOR)) {
        if (isTopLevelRow(row)) result.push(row)
      }
      return result
    }

    function turnOf(row) {
      const raw = row.getAttribute('data-chat-turn')
      if (raw === null || raw.trim() === '') return Number.NaN
      const value = Number(raw)
      return Number.isFinite(value) ? value : Number.NaN
    }

    function styleTextFor(config) {
      return [
        `[${SLEEP_ATTRIBUTE}="${SLEEP_VALUE}"] {`,
        '  content-visibility: auto;',
        `  contain-intrinsic-block-size: auto var(${HEIGHT_PROPERTY}, ${DEFAULT_HEIGHT}px);`,
        '}',
      ].join('\n')
    }

    class LongChatLite {
      constructor(win = window) {
        this.win = win
        this.doc = win.document
        this.config = normalizeConfig(win[BOOT_GLOBAL])
        this.active = false
        this.disposed = false
        this.paused = false
        this.style = null
        this.io = null
        this.ro = null
        this.themeObserver = null
        this.fontsReady = null
        this.states = new WeakMap()
        this.tracked = new Set()
        this.listeners = []
        this.bootTimers = []
        this.scanTimer = null
        this.scanDue = Infinity
        this.sleepTimer = null
        this.sleepDue = Infinity
        this.reflowPending = false
        this.reflowFrame = null
        this.reflowInnerFrame = null
        this.maxTurn = -Infinity
        this.widthProbe = null
        this.widthKnown = false
        this.widthPx = 0
        this.scrollRoot = null
        this.world = null

        this.onIntersect = entries => this.intersect(entries)
        this.onResize = entries => this.resize(entries)
        this.onScroll = () => this.scheduleScan(300)
        this.onActivity = () => this.scheduleScan(180)
        this.onFonts = () => this.scheduleReflow('fonts')
        this.onThemeMutations = records => this.themeMutations(records)
        this.onFontsReady = () => this.scheduleReflow('fonts-ready')
      }

      supports() {
        return typeof this.win.IntersectionObserver === 'function'
          && typeof this.win.ResizeObserver === 'function'
          && typeof this.win.requestAnimationFrame === 'function'
          && this.win.CSS?.supports?.('content-visibility', 'auto') === true
          && this.win.CSS?.supports?.('contain-intrinsic-block-size', 'auto 1px') === true
      }

      log(...args) {
        if (this.config.debug) console.info('[dsh-long-chat-lite]', ...args)
      }

      warn(...args) {
        console.warn('[dsh-long-chat-lite]', ...args)
      }

      start() {
        if (this.disposed || this.active) return
        if (!this.config.enabled) {
          this.log('disabled by profile config')
          return
        }
        if (!this.doc?.head || !this.supports()) {
          this.warn('browser lacks the required CSS/observer capabilities; plugin is inactive')
          return
        }
        this.style = this.doc.createElement('style')
        this.style.id = STYLE_ID
        this.style.setAttribute('data-dsh-long-chat-lite-style', '')
        this.style.textContent = styleTextFor(this.config)
        this.doc.head.appendChild(this.style)

        this.io = this.createIntersectionObserver(null)
        this.ro = new this.win.ResizeObserver(this.onResize)
        this.themeObserver = new this.win.MutationObserver(this.onThemeMutations)
        this.themeObserver.observe(this.doc.body, {
          attributes: true, attributeFilter: ['style', 'data-ds-dark-theme'], attributeOldValue: true,
        })
        this.themeObserver.observe(this.doc.documentElement, {
          attributes: true, attributeFilter: ['style'], attributeOldValue: true,
        })

        const listen = (target, type, listener, options) => {
          target.addEventListener(type, listener, options)
          this.listeners.push(() => target.removeEventListener(type, listener, options))
        }
        listen(this.doc, 'scroll', this.onScroll, { capture: true, passive: true })
        listen(this.doc, 'pointerdown', this.onActivity, { capture: true, passive: true })
        listen(this.doc, 'focusin', this.onActivity, { capture: true, passive: true })
        listen(this.doc, 'keydown', this.onActivity, { capture: true, passive: true })
        listen(this.doc, 'visibilitychange', this.onActivity, { capture: true, passive: true })
        listen(this.win, 'resize', this.onActivity, { passive: true })
        listen(this.win, 'pageshow', this.onActivity, { passive: true })
        try {
          if (this.doc.fonts?.addEventListener) listen(this.doc.fonts, 'loadingdone', this.onFonts)
          if (this.doc.fonts?.ready?.then) this.doc.fonts.ready.then(this.onFontsReady, () => {})
        } catch (_) { /* FontFaceSet is optional. */ }

        this.active = true
        this.world = {
          version: VERSION,
          getSnapshot: () => this.snapshot(),
          refresh: () => this.scheduleScan(0),
        }
        this.win[API_GLOBAL] = this.world
        this.scan()
        // The shell can still be composing its first React tree when plugins
        // apply. A few bounded retries cover that boot-only race; afterwards
        // viewport activity is the trigger, not a permanent polling loop.
        for (const delay of [80, 260, 700, 1600, 3200]) {
          this.bootTimers.push(this.win.setTimeout(() => this.scheduleScan(0), delay))
        }
        this.log('active', this.config)
      }

      snapshot() {
        let dormant = 0
        let measured = 0
        for (const row of this.tracked) {
          const state = this.states.get(row)
          if (state?.dormant) dormant++
          if (state?.measured) measured++
        }
        return {
          version: VERSION,
          active: this.active,
          enabled: this.config.enabled,
          paused: this.paused,
          tracked: this.tracked.size,
          measured,
          dormant,
          maxTurn: Number.isFinite(this.maxTurn) ? this.maxTurn : null,
          widthPx: this.widthKnown ? this.widthPx : null,
          wakeMarginPx: this.config.wakeMarginPx,
          quietMs: this.config.quietMs,
        }
      }

      createIntersectionObserver(root) {
        return new this.win.IntersectionObserver(this.onIntersect, {
          root,
          rootMargin: `${this.config.wakeMarginPx}px 0px ${this.config.wakeMarginPx}px 0px`,
          threshold: 0,
        })
      }

      /**
       * The actual scroller clips its descendants, so rootMargin on the
       * viewport cannot wake rows hidden behind the composer. Observe against
       * the scroller itself; its expanded root then provides a real buffer.
       */
      findScrollRoot(row) {
        let element = row.parentElement
        while (element !== null && element !== this.doc.body && element !== this.doc.documentElement) {
          const overflow = this.win.getComputedStyle(element).overflowY
          if (overflow === 'auto' || overflow === 'scroll' || overflow === 'overlay') return element
          element = element.parentElement
        }
        return null
      }

      setScrollRoot(root) {
        if (root === this.scrollRoot) return
        this.io?.disconnect()
        this.scrollRoot = root
        this.io = this.createIntersectionObserver(root)
        for (const row of this.tracked) {
          const state = this.states.get(row)
          if (state !== undefined) state.near = null
          this.io.observe(row)
        }
      }

      ensureState(row) {
        const old = this.states.get(row)
        if (old !== undefined) return old
        const state = {
          row, height: 0, measured: false, near: null,
          dormant: false, roObserved: false, heightAt: 0,
        }
        this.states.set(row, state)
        this.tracked.add(row)
        this.io.observe(row)
        this.observeSize(state)
        return state
      }

      observeSize(state) {
        if (state.roObserved || state.dormant) return
        this.ro.observe(state.row)
        state.roObserved = true
      }

      /** One bounded read of native top-level rows; never descends into them. */
      scan() {
        if (!this.active || this.disposed) return
        let rows
        try { rows = rowCollection(this.doc) } catch (error) { this.warn('row scan failed', error); return }
        if (rows.length > 0) {
          const root = this.findScrollRoot(rows[0])
          if (root !== null && root !== this.scrollRoot) this.setScrollRoot(root)
        }
        const seen = new Set()
        for (const row of rows) {
          seen.add(row)
          this.ensureState(row)
        }
        for (const row of [...this.tracked]) {
          if (!seen.has(row) || !row.isConnected) this.release(row)
        }
        if (this.widthProbe === null || !this.tracked.has(this.widthProbe)) {
          this.widthProbe = this.tracked.values().next().value ?? null
          this.widthKnown = false
          const probe = this.widthProbe
          if (probe !== null) {
            const state = this.states.get(probe)
            if (state?.dormant) {
              // Width must remain observable even if the probe is asleep.
              this.ro.observe(probe)
              state.roObserved = true
            }
          }
        }
        this.recomputeTurns()
        const now = this.win.performance.now()
        for (const row of this.tracked) this.maybeSleep(this.states.get(row), now)
      }

      release(row) {
        const state = this.states.get(row)
        if (state === undefined) return
        this.io?.unobserve(row)
        this.ro?.unobserve(row)
        if (state.dormant) {
          row.removeAttribute(SLEEP_ATTRIBUTE)
          row.style.removeProperty(HEIGHT_PROPERTY)
        }
        this.states.delete(row)
        this.tracked.delete(row)
        if (this.widthProbe === row) {
          this.widthProbe = null
          this.widthKnown = false
        }
      }

      recomputeTurns() {
        let max = -Infinity
        for (const row of this.tracked) {
          const turn = turnOf(row)
          if (Number.isFinite(turn) && turn > max) max = turn
        }
        this.maxTurn = max
      }

      /** Latest turn is streaming/folding; the one before it is still settling. */
      protectedRow(row) {
        const turn = turnOf(row)
        return Number.isFinite(turn) && Number.isFinite(this.maxTurn) && turn >= this.maxTurn - 1
      }

      intersect(entries) {
        if (!this.active || this.disposed) return
        const now = this.win.performance.now()
        for (const entry of entries) {
          const state = this.states.get(entry.target)
          if (state === undefined) continue
          state.near = entry.isIntersecting
          if (entry.isIntersecting) this.wake(state)
          else this.maybeSleep(state, now)
        }
      }

      resize(entries) {
        if (!this.active || this.disposed) return
        const now = this.win.performance.now()
        for (const entry of entries) {
          const state = this.states.get(entry.target)
          if (state === undefined) continue
          const first = Array.isArray(entry.borderBoxSize) ? entry.borderBoxSize[0] : entry.borderBoxSize
          const inline = first?.inlineSize ?? entry.contentRect?.width ?? 0
          const block = first?.blockSize ?? entry.contentRect?.height ?? 0
          if (entry.target === this.widthProbe && inline > 0) {
            if (!this.widthKnown) {
              this.widthKnown = true
              this.widthPx = inline
            } else if (Math.abs(inline - this.widthPx) > 0.5) {
              this.widthPx = inline
              this.scheduleReflow('width')
            }
          }
          // A dormant row's block measurement is its fallback, not new content.
          if (state.dormant) continue
          if (block > 0 && (!state.measured || Math.abs(block - state.height) > 0.01)) {
            state.height = block
            state.measured = true
            state.heightAt = now
          }
          this.maybeSleep(state, now)
        }
      }

      maybeSleep(state, now = this.win.performance.now()) {
        if (!this.active || this.disposed || this.paused || state === undefined) return false
        if (state.dormant || state.near !== false || !state.measured || !(state.height > 0)) return false
        if (!state.row.isConnected || this.protectedRow(state.row)) return false
        const age = now - state.heightAt
        if (age < this.config.quietMs) {
          this.scheduleSleepPass(this.config.quietMs - age)
          return false
        }
        this.sleep(state)
        return true
      }

      sleep(state) {
        if (state.dormant) return
        const row = state.row
        // The fallback is always a real previously rendered height. This is
        // what keeps the scrollbar and all DSH scroll anchors byte-for-byte
        // stable when the row stops doing style/layout work.
        row.style.setProperty(HEIGHT_PROPERTY, formatHeight(state.height))
        row.setAttribute(SLEEP_ATTRIBUTE, SLEEP_VALUE)
        state.dormant = true
        if (row !== this.widthProbe) {
          this.ro.unobserve(row)
          state.roObserved = false
        }
      }

      wake(state) {
        if (state.dormant) {
          state.row.removeAttribute(SLEEP_ATTRIBUTE)
          state.dormant = false
        }
        this.observeSize(state)
      }

      scheduleSleepPass(delay) {
        if (!this.active || this.disposed) return
        const due = this.win.performance.now() + Math.max(0, delay)
        if (this.sleepTimer !== null && this.sleepDue <= due) return
        if (this.sleepTimer !== null) this.win.clearTimeout(this.sleepTimer)
        this.sleepDue = due
        this.sleepTimer = this.win.setTimeout(() => {
          this.sleepTimer = null
          this.sleepDue = Infinity
          if (!this.active || this.disposed || this.paused) return
          const now = this.win.performance.now()
          for (const row of this.tracked) this.maybeSleep(this.states.get(row), now)
        }, Math.max(0, delay))
      }

      scheduleScan(delay = 180) {
        if (!this.active || this.disposed) return
        const due = this.win.performance.now() + delay
        if (this.scanTimer !== null) {
          if (this.scanDue <= due) return
          this.win.clearTimeout(this.scanTimer)
        }
        this.scanDue = due
        this.scanTimer = this.win.setTimeout(() => {
          this.scanTimer = null
          this.scanDue = Infinity
          this.scan()
        }, Math.max(0, delay))
      }

      themeMutations(records) {
        if (!this.active || this.disposed) return
        let reflow = false
        for (const record of records) {
          if (record.attributeName === 'data-ds-dark-theme') { reflow = true; break }
          if (record.attributeName === 'style') {
            const now = record.target.getAttribute('style')
            if (typographySignature(record.oldValue) !== typographySignature(now)) { reflow = true; break }
          }
        }
        if (reflow) this.scheduleReflow('theme')
      }

      /**
       * Typography/width changes invalidate every cached height. Wake all rows
       * for two frames, measure natural heights once, then sleep only rows
       * that are still far outside the viewport.
       */
      scheduleReflow(reason) {
        if (!this.active || this.disposed) return
        this.paused = true
        if (this.reflowPending) return
        this.reflowPending = true
        this.log('measuring after', reason)
        this.reflowFrame = this.win.requestAnimationFrame(() => {
          this.reflowFrame = null
          this.reflowInnerFrame = this.win.requestAnimationFrame(() => {
            this.reflowInnerFrame = null
            this.finishReflow()
          })
        })
      }

      finishReflow() {
        this.reflowPending = false
        if (!this.active || this.disposed) return
        for (const row of this.tracked) {
          const state = this.states.get(row)
          if (state !== undefined) this.wake(state)
        }
        const now = this.win.performance.now()
        // One layout is forced by the first read; the rest are cached reads.
        for (const row of this.tracked) {
          if (!row.isConnected) continue
          const state = this.states.get(row)
          if (state === undefined) continue
          const height = row.getBoundingClientRect().height
          if (height > 0) {
            state.height = height
            state.measured = true
            state.heightAt = now
          }
        }
        this.paused = false
        for (const row of this.tracked) this.maybeSleep(this.states.get(row), now)
      }

      dispose() {
        if (this.disposed) return
        this.disposed = true
        this.active = false
        for (const timer of this.bootTimers) this.win.clearTimeout(timer)
        this.bootTimers = []
        if (this.scanTimer !== null) this.win.clearTimeout(this.scanTimer)
        if (this.sleepTimer !== null) this.win.clearTimeout(this.sleepTimer)
        this.scanTimer = null
        this.sleepTimer = null
        if (this.reflowFrame !== null) this.win.cancelAnimationFrame(this.reflowFrame)
        if (this.reflowInnerFrame !== null) this.win.cancelAnimationFrame(this.reflowInnerFrame)
        for (const row of this.tracked) {
          this.io?.unobserve(row)
          this.ro?.unobserve(row)
          row.removeAttribute(SLEEP_ATTRIBUTE)
          row.style.removeProperty(HEIGHT_PROPERTY)
        }
        this.tracked.clear()
        this.states = new WeakMap()
        this.io?.disconnect()
        this.ro?.disconnect()
        this.themeObserver?.disconnect()
        for (const remove of this.listeners) remove()
        this.listeners = []
        this.style?.remove()
        this.style = null
        this.scrollRoot = null
        if (this.win[API_GLOBAL] === this.world) delete this.win[API_GLOBAL]
        this.world = null
        this.io = null
        this.ro = null
        this.themeObserver = null
      }
    }

    function apply(ctx) {
      let runtime = null
      try {
        runtime = new LongChatLite(window)
        ctx.effect(() => {
          try { runtime.start() } catch (error) {
            console.warn('[dsh-long-chat-lite] client disabled after an initialization error', error)
            try { runtime.dispose() } catch (_) {}
          }
          return () => runtime.dispose()
        }, 'dsh-long-chat-lite: offscreen history governor')
      } catch (error) {
        console.warn('[dsh-long-chat-lite] apply failed; host UI is untouched', error)
        try { runtime?.dispose() } catch (_) {}
      }
    }

    module.exports = {
      apply,
      inject: [],
      _internals: { normalizeConfig, formatHeight, typographySignature, isTopLevelRow, styleTextFor, LongChatLite },
    }
    return module.exports
  },
})
