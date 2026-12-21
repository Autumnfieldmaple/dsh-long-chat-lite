/**
 * Host half of dsh-long-chat-lite.
 *
 * The browser bundle is deliberately self-contained (no React or third-party
 * imports). This host half only validates the entry config and publishes that
 * small, plain-data object into each served index as a boot global.
 */

export const name = 'dsh-long-chat-lite'

export const BOOT_GLOBAL = '__DSH_LONG_CHAT_LITE__'

export const DEFAULTS = Object.freeze({
  enabled: true,
  wakeMarginPx: 800,
  quietMs: 700,
  cssInvalidationGate: true,
  debug: false,
})

function finiteNumber(value, fallback, min, max) {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.min(max, Math.max(min, value))
    : fallback
}

/** Normalize the user-facing config. Invalid fields fall back; none can throw. */
export function normalizeConfig(raw) {
  const input = raw !== null && typeof raw === 'object' ? raw : {}
  return {
    enabled: typeof input.enabled === 'boolean' ? input.enabled : DEFAULTS.enabled,
    wakeMarginPx: Math.round(finiteNumber(input.wakeMarginPx, DEFAULTS.wakeMarginPx, 0, 5000)),
    quietMs: Math.round(finiteNumber(input.quietMs, DEFAULTS.quietMs, 0, 10000)),
    cssInvalidationGate: typeof input.cssInvalidationGate === 'boolean'
      ? input.cssInvalidationGate : DEFAULTS.cssInvalidationGate,
    debug: input.debug === true,
  }
}

/** Plain inline assignment; the protocol intentionally uses no user strings. */
export function bootScript(config) {
  const value = JSON.stringify(normalizeConfig(config))
    .replace(/</gu, '\\u003c')
    .replace(/\u2028/gu, '\\u2028')
    .replace(/\u2029/gu, '\\u2029')
  return `<script>window[${JSON.stringify(BOOT_GLOBAL)}]=${value}</script>`
}

/** Insert the boot config immediately after the opening body tag. */
export function injectBootConfig(html, config) {
  const script = bootScript(config)
  const body = /<body(?:\s[^>]*)?>/iu.exec(html)
  if (body === null) return `${html}${script}`
  const at = body.index + body[0].length
  return `${html.slice(0, at)}${script}${html.slice(at)}`
}

/**
 * Register the boot-config bridge when a web server is present. Non-web
 * profiles simply do not mount the client face; no service is required here.
 */
export function apply(ctx, rawConfig) {
  const config = normalizeConfig(rawConfig)
  ctx.inject(['webServer'], (httpCtx) => {
    httpCtx.effect(
      () => httpCtx.webServer.tapIndex(html => injectBootConfig(html, config)),
      'dsh-long-chat-lite: boot config bridge',
    )
  })
  if (config.debug) {
    console.info(`[dsh-long-chat-lite] host ready ${JSON.stringify(config)}`)
  }
}
