import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { normalizeConfig, injectBootConfig, BOOT_GLOBAL } from '../lib/index.js'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')

function loadClient() {
  const source = fs.readFileSync(join(root, 'lib/client.js'), 'utf8')
  let exported
  const window = {
    __ModuleLoader__: {
      load(definition) {
        assert.equal(definition.id, 'dsh-long-chat-lite')
        exported = definition.factory()
      },
    },
  }
  vm.runInNewContext(source, { window, console })
  return exported
}

const client = loadClient()
const {
  normalizeConfig: clientConfig, formatHeight, typographySignature, isTopLevelRow, styleTextFor,
  DYNAMIC_PSEUDO, GATE_SENTINEL,
} = client._internals

test('host config fills defaults and clamps invalid ranges', () => {
  assert.deepEqual(normalizeConfig(undefined), { enabled: true, wakeMarginPx: 800, quietMs: 700, cssInvalidationGate: true, debug: false })
  assert.deepEqual(normalizeConfig({ enabled: false, wakeMarginPx: -1, quietMs: 999999, debug: 'yes' }),
    { enabled: false, wakeMarginPx: 0, quietMs: 10000, cssInvalidationGate: true, debug: false })
  assert.deepEqual(normalizeConfig({ wakeMarginPx: '700', quietMs: NaN }), { enabled: true, wakeMarginPx: 800, quietMs: 700, cssInvalidationGate: true, debug: false })
  assert.equal(normalizeConfig({ cssInvalidationGate: false }).cssInvalidationGate, false)
})

test('client and host normalize the same config', () => {
  const raw = { enabled: true, wakeMarginPx: 1234.7, quietMs: 12.4, cssInvalidationGate: false, debug: true }
  assert.deepEqual({ ...clientConfig(raw) }, { enabled: true, wakeMarginPx: 1235, quietMs: 12, cssInvalidationGate: false, debug: true })
})

test('boot config is data-only and inserted inside body', () => {
  const html = '<html><head></head><body class="x"><div id="root"></div></body></html>'
  const result = injectBootConfig(html, { enabled: true, wakeMarginPx: 900, quietMs: 300 })
  assert.match(result, new RegExp(`<body class="x"><script>window\\[${JSON.stringify(BOOT_GLOBAL)}\\]=\\{`))
  assert.match(result, /"wakeMarginPx":900/)
  assert.ok(result.indexOf('<script>') < result.indexOf('<div id="root">'))
  assert.equal(injectBootConfig('<div>x</div>', {}).endsWith('</script>'), true)
})

test('height fallbacks stay finite and preserve measured subpixels', () => {
  assert.equal(formatHeight(123.4567), '123.4567px')
  assert.equal(formatHeight(37.328125), '37.328125px')
  assert.equal(formatHeight(0), '96px')
  assert.equal(formatHeight(Infinity), '96px')
  assert.equal(formatHeight(undefined), '96px')
})

test('only real typography declarations invalidate cached heights', () => {
  const base = '--dsh-content-font-size: 15px; --dsh-font-family-text: "A", sans-serif; --dsw-alias-bg-base: red'
  assert.equal(typographySignature(base), typographySignature(`${base}; --dcs-m-primary: #fff; --dcs-m-second: blue`))
  assert.notEqual(typographySignature(base), typographySignature(base.replace('15px', '18px')))
  assert.notEqual(typographySignature(base), typographySignature(base.replace('"A"', '"B"')))
  assert.notEqual(typographySignature(base), typographySignature(`${base}; font-size: 18px`))
  assert.equal(typographySignature(undefined), '')
  assert.equal(typographySignature('--dsh-content-font-size:15px'), typographySignature(' --dsh-content-font-size: 15px '))
})

test('sleep CSS only targets marked rows and uses the measured fallback', () => {
  const css = styleTextFor({})
  assert.match(css, /\[data-dsh-long-chat-lite="sleep"\]/)
  assert.match(css, /content-visibility: auto;/)
  assert.match(css, /contain-intrinsic-block-size: auto var\(--dsh-long-chat-lite-height, 96px\);/)
  assert.doesNotMatch(css, /!important/)
  assert.doesNotMatch(css, /data-chat-flow-key/)
  assert.match(css, /\[data-dsh-long-chat-lite-block="sleep"\]/)
  assert.match(css, /\[data-dsh-long-chat-lite-block="sleep"\] \{\n  content-visibility: hidden;/)
})

test('CSS gate skips interactive-state selectors and uses a private sentinel', () => {
  assert.equal(DYNAMIC_PSEUDO.test('.markdown p:has(> .katex)'), false)
  assert.equal(DYNAMIC_PSEUDO.test('body[data-dsh] [data-settings]:has(...)'), false)
  for (const state of [':hover', ':focus-visible', ':active', ':checked', ':disabled', ':target']) {
    assert.equal(DYNAMIC_PSEUDO.test(`.card${state}:has(.child)`), true)
  }
  assert.equal(GATE_SENTINEL.includes('dsh-long-chat-lite'), true)
})

test('nested process rows are not treated as independent top-level rows', () => {
  const top = { isConnected: true, parentElement: { closest: () => null } }
  const nested = { isConnected: true, parentElement: { closest: selector => ({ selector }) } }
  const removed = { isConnected: false, parentElement: { closest: () => null } }
  assert.equal(isTopLevelRow(top), true)
  assert.equal(isTopLevelRow(nested), false)
  assert.equal(isTopLevelRow(removed), false)
})

test('client module exports only the plugin contract plus inert test helpers', () => {
  assert.equal(typeof client.apply, 'function')
  assert.deepEqual([...client.inject], [])
})

test('client bundle has no imports, prototype patches, or third-party selectors', () => {
  const source = fs.readFileSync(join(root, 'lib/client.js'), 'utf8')
  assert.doesNotMatch(source, /^\s*import\s/m)
  assert.doesNotMatch(source, /require\(/)
  assert.doesNotMatch(source, /prototype\s*\./)
  assert.doesNotMatch(source, /smooth-stream|dsm-|dcs-composer|__reactFiber|__reactProps/)
})
