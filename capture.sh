#!/usr/bin/env bash
set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
RUNTIME_DIR="${RUNTIME_DIR:-/home/runner/work/_temp/omgithub-runtime}"
: "${CAPTURE_URL:?Set CAPTURE_URL to the exact preview URL.}"
: "${CAPTURE_DIR:?Set CAPTURE_DIR to an output directory outside the source tree.}"

# Time setup commands individually; browser operations are timed in the Node runner.
timed() { /usr/bin/time -p "$@"; }
timed test -d "$PROJECT_DIR/public"
timed mkdir -p "$CAPTURE_DIR"
case "$CAPTURE_DIR/" in
  "$PROJECT_DIR/"*) echo 'CAPTURE_DIR must be outside the project source tree.' >&2; exit 1 ;;
esac

timed node --input-type=module <<'NODE'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { readFileSync } from 'node:fs'
import { performance } from 'node:perf_hooks'

const output = process.env.CAPTURE_DIR
const url = process.env.CAPTURE_URL
const runtime = join(process.env.HOME, '.local/share/omgithub-playwright')
const require = createRequire(join(runtime, 'package.json'))
const { chromium } = require('playwright')
const configPath = join(runtime, process.platform === 'darwin' ? 'metal.json' : 'linux.json')
const config = JSON.parse(readFileSync(configPath, 'utf8'))
if (process.platform === 'linux') {
  const displayPath = join(runtime, 'display')
  process.env.DISPLAY ||= ':' + readFileSync(displayPath, 'utf8').trim()
}

async function timed(label, operation) {
  const start = performance.now()
  try {
    return await operation()
  } finally {
    console.log(`${label}: real ${((performance.now() - start) / 1000).toFixed(2)}s`)
  }
}
function failure(message, exitCode = 1) {
  const error = new Error(message)
  error.exitCode = exitCode
  return error
}
function isBrowserInfrastructureError(error) {
  return /timeout|disconnected|target closed|browser has been closed|protocol error/i.test(error.message || '')
}
let browser
let exitCode = 0
try {
  browser = await timed('browser launch', () => chromium.launch({
    ...config.browser.launchOptions,
    timeout: 30000,
  })).catch(error => { throw failure(`Browser launch failed: ${error.message}`, 75) })

  for (const [name, width, height] of [['desktop', 1440, 900], ['mobile', 390, 844]]) {
    const page = await timed(`${name} page creation`, () => browser.newPage({ viewport: { width, height } }))
      .catch(error => { throw failure(`Browser page creation failed: ${error.message}`, 75) })
    const pageErrors = []
    const badResponses = []
    page.on('pageerror', error => pageErrors.push(error.message))
    page.on('response', response => {
      if (response.status() >= 400 && new URL(response.url()).origin === new URL(url).origin) {
        badResponses.push(`${response.status()} ${response.url()}`)
      }
    })
    let response
    try {
      response = await timed(`${name} navigation`, () => page.goto(url, { waitUntil: 'load', timeout: 45000 }))
    } catch (error) {
      throw failure(`Navigation failed: ${error.message}`, 75)
    }
    if (!response?.ok()) {
      const status = response?.status()
      throw failure(`Preview returned HTTP ${status ?? 'no response'} for ${url}`,
        !status || status === 408 || status === 429 || status >= 500 ? 75 : 1)
    }

    await timed(`${name} document readiness`, async () => {
      await page.locator('body').waitFor({ state: 'visible', timeout: 15000 })
      await page.waitForFunction(() => document.readyState === 'complete', { timeout: 15000 })
      await page.evaluate(() => document.fonts.ready)
      await page.locator('canvas#game').waitFor({ state: 'visible', timeout: 15000 })
      const gameLoaded = await page.evaluate(() => Boolean(document.querySelector('script[src="game.js"]')))
      if (!gameLoaded) throw failure('Expected game script is missing from the rendered document.')
    })

    // Start the game when its title screen is present, so screenshots show the live canvas and HUD.
    const play = page.locator('#play')
    if (await play.count()) await timed(`${name} enter game`, () => play.click({ timeout: 10000 }))
    await timed(`${name} canvas render`, async () => {
      await page.waitForTimeout(700)
      const rendered = await page.evaluate(() => {
        const canvas = document.querySelector('canvas#game')
        if (!canvas || canvas.width < 2 || canvas.height < 2) return false
        const context = canvas.getContext('2d')
        if (!context) return false
        const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data
        let colored = 0
        for (let i = 0; i < pixels.length; i += Math.max(4, Math.floor(pixels.length / 4000 / 4) * 4)) {
          if (pixels[i] || pixels[i + 1] || pixels[i + 2]) colored++
        }
        return colored > 10
      })
      if (!rendered) throw failure('Game canvas did not render visible content.')
      if (pageErrors.length) throw failure(`Page script error: ${pageErrors.join('; ')}`)
      if (badResponses.length) throw failure(`Failed same-origin resource: ${badResponses.join('; ')}`)
    })
    await timed(`${name} screenshot`, () => page.screenshot({
      path: join(output, `final-${name}.png`),
      fullPage: false,
      timeout: 30000,
    })).catch(error => {
      throw failure(`Screenshot failed: ${error.message}`, isBrowserInfrastructureError(error) ? 75 : 1)
    })
    await timed(`${name} page close`, () => page.close()).catch(error => {
      throw failure(`Browser page close failed: ${error.message}`, 75)
    })
  }
} catch (error) {
  console.error(error)
  exitCode = error.exitCode || 1
} finally {
  if (browser) {
    try {
      await timed('browser close', () => browser.close())
    } catch (error) {
      console.error(`Browser close failed: ${error.message}`)
      exitCode ||= 75
    }
  }
}
process.exitCode = exitCode
NODE
