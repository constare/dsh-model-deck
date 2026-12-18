/**
 * Host half of dsh-model-deck: everything a browser must not do.
 *
 * 1. reveal the user's skin folder in the desktop file manager;
 * 2. list the skins found there;
 * 3. import a skin folder, or a .zip, picked in the browser;
 * 4. delete one imported skin.
 *
 * User skins live in `<DSH_HOME or ~/.dsh>/dsh-model-deck/skins/<id>/` because the
 * package itself is replaced wholesale on every install; that folder survives
 * upgrades and uninstalls (nothing here ever deletes the skins root). The built-in
 * skins stay inside the package and remain readable as reference examples.
 *
 * Routes ride the composition's `connection` carrier - the same authenticated
 * browser-to-host channel the rest of DSH uses. Folder ids are strictly validated
 * and every imported file path must stay inside that folder.
 */
import { execFile, spawn } from 'node:child_process'
import { appendFileSync, existsSync } from 'node:fs'
import { homedir } from 'node:os'
import { inflateRawSync } from 'node:zlib'
import { lstat, mkdir, readdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises'
import { basename, dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
// macOS 的重启实现独立放在 restart-macos.js（Windows 的 WMI 重启仍在本文件下方）；
// 这里同时 re-export，Mac 侧测试可以直接从 index.js 取 macRestartTargets / restartDshProcessMac。
import { MAC_RESTART_SCRIPT, macRestartTargets, restartDshProcessMac } from './restart-macos.js'
export { MAC_RESTART_SCRIPT, macRestartTargets, restartDshProcessMac }

export const name = 'dsh-model-deck'
/** The browser-to-host route carrier. */
export const inject = ['connection']

/** Browser-relative routes the settings page posts to. */
export const OPEN_SKINS_PATH = '/api/model-deck.open-skins'
export const SKINS_LIST_PATH = '/api/model-deck.skins'
export const SKINS_IMPORT_PATH = '/api/model-deck.skins.import'
export const SKINS_DELETE_PATH = '/api/model-deck.skins.delete'
export const SKINS_IMPORT_PACKAGE_PATH = '/api/model-deck.skins.import-package'
export const RESTART_PATH = '/api/model-deck.restart'

/**
 * 「记忆窗口大小」的启动脚本（按宿主平台二选一）。
 *
 * 桌面壳在页面加载完就显示窗口，而 Client 插件模块那时还没取到；比那更早的钩子只有
 * index 注入表 —— 壳在启动阶段就把这些行交给页面，所以这段脚本能在**首帧之前**把
 * 尺寸还原掉，窗口第一次显示就是对的，不闪。
 *
 * 记录就是设置页改的那两个 localStorage 键：
 *   dsh-model-deck:skin-enabled          总开关（'1' / '0'）
 *   dsh-model-deck:remember-window-size  本功能开关（'1' / '0'）
 *   dsh-model-deck:window-size           {"width":N,"height":N}（内容区 CSS 像素）
 *
 * 尺寸一律按**内容区的逻辑像素**（innerWidth / innerHeight）记，不碰物理像素：换屏幕
 * 或改缩放比例时逻辑尺寸不变，视觉大小也就跟着不变；真超出当前屏幕可用范围时再收进去。
 * Web 端没有桌面桥，脚本直接返回。
 *
 * 平台分流（2026-12-17）：Windows 使用原来的 0.0.103–0.0.115 逻辑（字节不变，避免影响
 * Windows 上的既有行为）；macOS 使用修复版 —— 原生最小窗口 520×600、单次 resizeTo +
 * 异步复核、还原期间不写记忆，修掉 macOS 上 outer 先变 / inner 后变时旧 guard 反复
 * resizeTo 导致窗口来回跳并把中间尺寸写进 localStorage 的问题。
 */
export const WINDOW_BOOT_SCRIPT_WINDOWS = `(function () {
  try {
    var bridge = globalThis.dshDesktop;
    if (!bridge || bridge.protocolVersion !== 1) return;

    var ENABLED_KEY = 'dsh-model-deck:skin-enabled';
    var TOGGLE_KEY = 'dsh-model-deck:remember-window-size';
    var SIZE_KEY = 'dsh-model-deck:window-size';
    /* 与 client.js 的 OTHER_DEFAULTS_KEY 同值：0.0.112 的一次性复位没跑之前，
       旧版留下的 remember-window-size='1' 不能在第一帧就先把窗口拉大。 */
    var OTHER_DEFAULTS_KEY = 'dsh-model-deck:other-defaults:v1';
    var MIN_WIDTH = 480;
    var MIN_HEIGHT = 360;
    var MAX_SIZE = 10000;

    function flag(key) {
      try { return localStorage.getItem(key) === '1' } catch (error) { return false }
    }
    function on() { return flag(ENABLED_KEY) && flag(TOGGLE_KEY) && flag(OTHER_DEFAULTS_KEY) }

    function readSize() {
      try {
        var text = localStorage.getItem(SIZE_KEY);
        if (!text) return null;
        var value = JSON.parse(text);
        if (!value || typeof value !== 'object') return null;
        var width = Math.round(Number(value.width));
        var height = Math.round(Number(value.height));
        if (!isFinite(width) || !isFinite(height)) return null;
        if (width < MIN_WIDTH || height < MIN_HEIGHT) return null;
        if (width > MAX_SIZE || height > MAX_SIZE) return null;
        return { width: width, height: height };
      } catch (error) { return null }
    }

    function writeSize(size) {
      try { localStorage.setItem(SIZE_KEY, JSON.stringify(size)) } catch (error) {}
    }

    /* 外框 − 内容区：DSH 的窗口是无边框的，差值很小但不为 0。 */
    var frameW = Math.max(0, Math.round(outerWidth - innerWidth));
    var frameH = Math.max(0, Math.round(outerHeight - innerHeight));
    var availW = Math.round(screen.availWidth) || 1920;
    var availH = Math.round(screen.availHeight) || 1080;

    function clamp(size) {
      return {
        width: Math.min(Math.max(size.width, MIN_WIDTH), Math.max(MIN_WIDTH, availW - frameW)),
        height: Math.min(Math.max(size.height, MIN_HEIGHT), Math.max(MIN_HEIGHT, availH - frameH))
      };
    }

    function applySize(target) {
      try { window.resizeTo(target.width + frameW, target.height + frameH) } catch (error) { return }
      /* 启动期窗口是隐藏的，渲染指标可能慢一拍：量一次，不对就按实测差值补一次。 */
      var dw = target.width - Math.round(innerWidth);
      var dh = target.height - Math.round(innerHeight);
      if (Math.abs(dw) > 1 || Math.abs(dh) > 1) {
        try { window.resizeTo(Math.round(outerWidth) + dw, Math.round(outerHeight) + dh) } catch (error) {}
      }
    }

    var saved = on() ? readSize() : null;
    if (saved !== null) {
      var target = clamp(saved);
      applySize(target);
      /* 宿主在显示窗口时会自己再设一次尺寸，把首帧前的还原覆盖掉 —— 以前只靠 300ms /
         1200ms 两次定时复核，那一下「先原始大小、再拉伸」是看得见的。现在启动窗口期内
         一旦尺寸漂移就**立刻**补回去（resize 事件里同步做），把那一帧压到最短；用户一有
         输入、或超过 2.5 秒就收手，绝不和用户自己的拖动打架。 */
      var guarding = true;
      var bootUntil = Date.now() + 2500;
      var settle = function () { guarding = false };
      var guard = function () {
        if (!guarding) return;
        if (Date.now() > bootUntil) { guarding = false; return }
        var dw = Math.abs(target.width - Math.round(innerWidth));
        var dh = Math.abs(target.height - Math.round(innerHeight));
        if (dw > 1 || dh > 1) applySize(target);
      };
      window.addEventListener('resize', guard, { passive: true });
      window.addEventListener('pointerdown', settle, { passive: true });
      window.addEventListener('keydown', settle, { passive: true });
      [60, 150, 300, 600, 1200].forEach(function (ms) { setTimeout(guard, ms) });
    }

    /* ---- 实时记录当前尺寸 ----------------------------------------------
       托盘关闭只是把窗口藏起来（不会触发 beforeunload），所以尺寸要在
       resize / 隐藏 / 退出这几个时机都记一次。 */
    function capture() {
      var width = Math.round(innerWidth);
      var height = Math.round(innerHeight);
      if (width < MIN_WIDTH || height < MIN_HEIGHT) return null;
      return { width: width, height: height };
    }
    function save() {
      if (!on()) return;
      var size = capture();
      if (size === null) return;
      var old = readSize();
      if (old !== null && old.width === size.width && old.height === size.height) return;
      writeSize(size);
    }

    var timer = null;
    window.addEventListener('resize', function () {
      clearTimeout(timer);
      timer = setTimeout(save, 600);
    }, { passive: true });
    document.addEventListener('visibilitychange', save);
    window.addEventListener('pagehide', save, { passive: true });
    window.addEventListener('beforeunload', save, { passive: true });
    setInterval(function () {
      if (document.visibilityState !== 'visible') return;
      save();
    }, 2000);
  } catch (error) {
    /* 一个窗口尺寸偏好绝不能打断启动。 */
  }
})();`

export const WINDOW_BOOT_SCRIPT_MACOS = `(function () {
  try {
    var bridge = globalThis.dshDesktop;
    if (!bridge || bridge.protocolVersion !== 1) return;

    var ENABLED_KEY = 'dsh-model-deck:skin-enabled';
    var TOGGLE_KEY = 'dsh-model-deck:remember-window-size';
    var SIZE_KEY = 'dsh-model-deck:window-size';
    /* 与 client.js 的 OTHER_DEFAULTS_KEY 同值：0.0.112 的一次性复位没跑之前，
       旧版留下的 remember-window-size='1' 不能在第一帧就先把窗口拉大。 */
    var OTHER_DEFAULTS_KEY = 'dsh-model-deck:other-defaults:v1';
    /* DSH 桌面端主窗口的原生最小尺寸是 520×600（main.js createWindow）；
       低于它的记录只会被原生窗口夹回最小值，直接当作无效记录。 */
    var MIN_WIDTH = 520;
    var MIN_HEIGHT = 600;
    var MAX_SIZE = 10000;

    function flag(key) {
      try { return localStorage.getItem(key) === '1' } catch (error) { return false }
    }
    function on() { return flag(ENABLED_KEY) && flag(TOGGLE_KEY) && flag(OTHER_DEFAULTS_KEY) }

    function readSize() {
      try {
        var text = localStorage.getItem(SIZE_KEY);
        if (!text) return null;
        var value = JSON.parse(text);
        if (!value || typeof value !== 'object') return null;
        var width = Math.round(Number(value.width));
        var height = Math.round(Number(value.height));
        if (!isFinite(width) || !isFinite(height)) return null;
        if (width < MIN_WIDTH || height < MIN_HEIGHT) return null;
        if (width > MAX_SIZE || height > MAX_SIZE) return null;
        return { width: width, height: height };
      } catch (error) { return null }
    }

    function writeSize(size) {
      try { localStorage.setItem(SIZE_KEY, JSON.stringify(size)) } catch (error) {}
    }

    /* 外框 − 内容区。每次发请求前现量一次。窗口无边框（DSH 的 hiddenInset /
       hidden 标题栏）时这是 0；有边框时是边框差值。 */
    function frameSize() {
      return {
        w: Math.max(0, Math.round(outerWidth - innerWidth)),
        h: Math.max(0, Math.round(outerHeight - innerHeight)),
      };
    }
    var availW = Math.round(screen.availWidth) || 1920;
    var availH = Math.round(screen.availHeight) || 1080;

    function clamp(size) {
      var frame = frameSize();
      return {
        width: Math.min(Math.max(size.width, MIN_WIDTH), Math.max(MIN_WIDTH, availW - frame.w)),
        height: Math.min(Math.max(size.height, MIN_HEIGHT), Math.max(MIN_HEIGHT, availH - frame.h)),
      };
    }

    /* 只发一次 resizeTo：Electron 的 window.resizeTo() 按「窗口外框」设置尺寸。
       0.0.114 的旧实现在同一个 tick 里立刻回读 innerWidth/innerHeight 并再发一次
       resizeTo；macOS 上 outer 先更新、inner 要等下一帧才更新，第二次请求用的是
       「已更新的外框 + 还没更新的内容区」，于是目标 1214×677 被算成 1148×600
       （2×目标 − 初始 1280×820）。那次 resize 又触发 resize 监听里的 guard，
       guard 再调 applySize，窗口就在两个尺寸之间来回跳，直到 2.5 秒到或用户
       碰一下。这里改成：单次请求 + 异步复核；复核只按当前实测值做平移。 */
    function requestSize(target) {
      var frame = frameSize();
      try { window.resizeTo(target.width + frame.w, target.height + frame.h) } catch (error) {}
    }

    var restoring = false;
    var saved = on() ? readSize() : null;
    if (saved !== null) {
      var target = clamp(saved);
      restoring = true;
      requestSize(target);

      var stopped = false;
      var restoreTimer = null;
      var attempts = 0;
      var bootUntil = Date.now() + 2500;
      var stopRestore = function () {
        if (stopped) return;
        stopped = true;
        restoring = false;
        if (restoreTimer !== null) { clearTimeout(restoreTimer); restoreTimer = null }
      };
      /* 每轮在独立任务里读值，距上一次 resizeTo 至少 180ms（上一轮已经落定），
         不再把 outer 的新值和 inner 的旧值混在一起算。只按内容区差值平移：
         outer + (target − inner)。最多补 4 次；用户一动手就立刻停手。 */
      var check = function () {
        restoreTimer = null;
        if (stopped) return;
        var dw = target.width - Math.round(innerWidth);
        var dh = target.height - Math.round(innerHeight);
        if (Math.abs(dw) > 1 || Math.abs(dh) > 1) {
          // 不用「当前 outer + 差值」相对修正：若 resizeTo 后 inner 尚未落定（>180ms 很常见，
          // 启动时主线程正忙），会把 outer 新值 + inner 旧值混在一起，越补越偏并把错误尺寸
          // 写进记忆。每次都按目标绝对重发，幂等；等 inner 追上即收敛。
          if (Date.now() > bootUntil || attempts >= 8) return; // 不解除 restoring，避免写入未收敛尺寸；用户输入仍可 stopRestore
          attempts++;
          requestSize(target);
          restoreTimer = setTimeout(check, 240);
          return;
        }
        stopRestore();
      };
      restoreTimer = setTimeout(check, 180);
      window.addEventListener('pointerdown', stopRestore, { passive: true });
      window.addEventListener('keydown', stopRestore, { passive: true });
    }

    /* ---- 实时记录当前尺寸 ----------------------------------------------
       托盘关闭只是把窗口藏起来（不会触发 beforeunload），所以尺寸要在
       resize / 隐藏 / 退出这几个时机都记一次。还原则进行中时一律不写，
       免得把还没落定的中间尺寸覆盖进记忆。 */
    function capture() {
      var width = Math.round(innerWidth);
      var height = Math.round(innerHeight);
      if (width < MIN_WIDTH || height < MIN_HEIGHT) return null;
      return { width: width, height: height };
    }
    function save() {
      if (!on()) return;
      if (restoring) return;
      var size = capture();
      if (size === null) return;
      var old = readSize();
      if (old !== null && old.width === size.width && old.height === size.height) return;
      writeSize(size);
    }

    var timer = null;
    window.addEventListener('resize', function () {
      clearTimeout(timer);
      timer = setTimeout(save, 600);
    }, { passive: true });
    document.addEventListener('visibilitychange', save);
    window.addEventListener('pagehide', save, { passive: true });
    window.addEventListener('beforeunload', save, { passive: true });
    setInterval(function () {
      if (document.visibilityState !== 'visible') return;
      save();
    }, 2000);
  } catch (error) {
    /* 一个窗口尺寸偏好绝不能打断启动。 */
  }
})();
`

export const WINDOW_BOOT_SCRIPT =
  process.platform === 'darwin' ? WINDOW_BOOT_SCRIPT_MACOS : WINDOW_BOOT_SCRIPT_WINDOWS

const SKIN_ID = /^[a-z0-9][a-z0-9-]{0,63}$/
const FILE_SEGMENT = /^[A-Za-z0-9._-]+$/
// Windows resolves these names to devices no matter the extension: writing
// `nul.css` silently succeeds and creates nothing.
const WINDOWS_DEVICE = /^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\..*)?$/i
const ALLOWED_FILE = /\.(css|json)$/i
const STYLE_FILE = /^[A-Za-z0-9._-]+\.css$/i
const MAX_FILES = 32
const MAX_FILE_BYTES = 256 * 1024
const MAX_TOTAL_BYTES = 1024 * 1024
const MAX_CSS_BYTES = 200 * 1024
const MAX_PACKAGE_BYTES = 2 * 1024 * 1024
const MAX_USER_SKINS = 64

/** DSH's home: `$DSH_HOME` wins, otherwise `~/.dsh` (same rule as dsh-home-paths). */
function dshHome() {
  const configured = process.env.DSH_HOME
  if (typeof configured === 'string' && configured.trim() !== '') return resolve(configured)
  return join(homedir(), '.dsh')
}

/** Where user skins live. Never inside the read-only package snapshot. */
function constareSkinsRoot() {
  return join(dshHome(), 'dsh-model-deck', 'skins')
}

function cleanText(value, max) {
  return typeof value === 'string' ? value.trim().slice(0, max) : ''
}

/** Reject CSS that could fetch remote resources or smuggle script hooks. */
function constareValidateCss(css) {
  if (typeof css !== 'string' || css.trim() === '') throw new Error('缺少皮肤样式（skin.css）')
  if (Buffer.byteLength(css, 'utf8') > MAX_CSS_BYTES) throw new Error('skin.css 太大（上限 200KB）')
  // Comments are not CSS: strip them first so a banner comment that mentions
  // "@import" or "url(http...)" cannot reject an otherwise safe skin.
  const plain = css.replace(/\/\*[\s\S]*?\*\//g, ' ')
  // CSS escapes decode before the stylesheet is parsed, so `\75 rl(...)` would
  // walk straight past the checks below. Refusing every backslash closes that
  // bypass in one line; no legitimate skin needs one.
  if (plain.indexOf('\\') !== -1) throw new Error('skin.css 不允许使用反斜杠转义')
  if (/@import/i.test(plain)) throw new Error('skin.css 不允许 @import')
  if (/expression\s*\(/i.test(plain)) throw new Error('skin.css 不允许 expression()')
  if (/javascript\s*:/i.test(plain)) throw new Error('skin.css 不允许 javascript:')
  if (/url\s*\(\s*['"]?\s*(?:https?:)?\/\//i.test(plain)) throw new Error('skin.css 不允许引用网络资源')
  // 字符串字面量之外仍可能带远程地址（image-set("https://…") / 协议相对 URL）或字体加载。
  const bare = plain.replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/g, '""')
  if (/(?:https?:)?\/\//i.test(plain) || /\b(?:image-set|-webkit-image-set)\s*\(/i.test(bare) || /@font-face\b/i.test(bare)) {
    throw new Error('skin.css 不允许引用网络资源')
  }
  // A skin must stay inside the slider; rewriting page-level elements would break the app.
  if (/(?:^|[},])\s*(?:html|body|:root|\*)\s*(?:,|{)/i.test(plain)) {
    throw new Error('skin.css 不允许改写全局元素（html / body / :root / *）')
  }
  // 旧规则只匹配段首/} /, 后紧跟的 html|body|:root|*；`body div`、`html[lang]`、
  // `:is(html) body`、`*::before`、`@media { body { … } }` 都能绕过。这里按规则
  // prelude 逐个 selector 检查 token（字符串已替换成 ""，不会误伤 content / 属性值）。
  const preludeRe = /(?:^|[{}])\s*([^{}@]+?)\s*\{/g
  let prelude
  while ((prelude = preludeRe.exec(bare)) !== null) {
    for (const rawSel of prelude[1].split(',')) {
      const sel = rawSel.trim()
      if (sel === '') continue
      if (/(?:^|[\s>+~,(])(?:html|body|:root)(?=$|[\s,.:#[>+~)])/i.test(sel)) {
        throw new Error('skin.css 不允许改写全局元素（html / body / :root / *）')
      }
      // `*` 只在明确挂在用户皮肤命名空间下才允许（如 .dmk-effort[data-dmk-skin=…] *）。
      if (/(?:^|[\s>+~,(])\*(?=$|[\s,.:#[>+~)])/.test(sel) && sel.indexOf('data-dmk-skin') === -1) {
        throw new Error('skin.css 不允许改写全局元素（html / body / :root / *）')
      }
    }
  }
  return css
}

/** Parse + validate one `skin.json`. Throws a user-readable message on error. */
function parseManifest(raw, folder) {
  let data
  try {
    data = JSON.parse(raw)
  } catch {
    throw new Error('skin.json 不是合法的 JSON')
  }
  if (data === null || typeof data !== 'object' || Array.isArray(data)) throw new Error('skin.json 必须是对象')
  const id = cleanText(data.id, 64) || folder
  if (!SKIN_ID.test(id)) throw new Error('id 只能用小写字母、数字和短横线')
  const name = cleanText(data.name, 40)
  if (name === '') throw new Error('skin.json 缺少 name')
  const style = cleanText(data.style, 80) || 'skin.css'
  if (!STYLE_FILE.test(style)) throw new Error('style 必须是皮肤文件夹内的 .css 文件名')
  return {
    id,
    name,
    version: cleanText(data.version, 20),
    author: cleanText(data.author, 40),
    description: cleanText(data.description, 160),
    scheme: data.scheme === 'dark' ? 'dark' : 'light',
    style,
  }
}

/** Read a small text file, refusing anything larger than `max` before loading it. */
async function readTextCapped(file, max) {
  // `lstat` does not follow the final symlink: a linked skin.json/style.css
  // must not be able to pull in a file outside the skins root.
  const info = await lstat(file)
  if (!info.isFile()) throw new Error('不是普通文件：' + basename(file))
  if (info.size > max) throw new Error('文件太大：' + basename(file) + '（上限 ' + Math.round(max / 1024) + 'KB）')
  return readFile(file, 'utf8')
}

/** Enumerate `<root>/<id>/skin.json` + its CSS. Bad skins are reported, not fatal. */
async function listSkins() {
  const root = constareSkinsRoot()
  let entries
  try {
    entries = await readdir(root, { withFileTypes: true })
  } catch (error) {
    if (error !== null && typeof error === 'object' && error.code === 'ENOENT') {
      return { dir: root, skins: [], errors: [] }
    }
    throw error
  }
  const skins = []
  const errors = []
  for (const entry of entries) {
    if (!entry.isDirectory()) continue
    if (!SKIN_ID.test(entry.name)) {
      errors.push({ id: entry.name, folder: entry.name, error: '文件夹名只能用小写字母、数字和短横线' })
      continue
    }
    // The whole list travels in one JSON response; cap the count so a smuggled
    // thousand-folder directory cannot stall the settings page.
    if (skins.length >= MAX_USER_SKINS) {
      errors.push({ id: entry.name, folder: entry.name, error: '用户皮肤超过 ' + MAX_USER_SKINS + ' 款，已忽略' })
      continue
    }
    let failureId = entry.name
    try {
      const folder = join(root, entry.name)
      const manifest = parseManifest(await readTextCapped(join(folder, 'skin.json'), MAX_FILE_BYTES), entry.name)
      failureId = manifest.id
      const css = constareValidateCss(await readTextCapped(join(folder, manifest.style), MAX_FILE_BYTES))
      skins.push({ ...manifest, folder: entry.name, css })
    } catch (error) {
      // folder 是磁盘目录名（删除要用）；id 尽量取 manifest id（手工改名目录 folder≠id 时
      // 客户端才能用当前选择 / 随机池里的 user-<id> 认出它只是校验失败、不是被删了）。
      errors.push({ id: failureId, folder: entry.name, error: error instanceof Error ? error.message : String(error) })
    }
  }
  skins.sort((a, b) => a.folder.localeCompare(b.folder))
  return { dir: root, skins, errors }
}

/** Validate one uploaded file entry and return a safe relative path. */
function safeFilePath(rawPath) {
  const path = typeof rawPath === 'string' ? rawPath.replace(/\\/g, '/') : ''
  if (path === '' || path.startsWith('/') || path.includes('..')) throw new Error('文件路径不安全：' + path)
  const parts = path.split('/')
  for (const part of parts) {
    if (part === '' || part === '.' || part === '..' || !FILE_SEGMENT.test(part)) {
      throw new Error('文件路径不安全：' + path)
    }
    if (process.platform === 'win32' && WINDOWS_DEVICE.test(part)) throw new Error('文件名不能是系统设备名：' + path)
  }
  if (!ALLOWED_FILE.test(path)) throw new Error('只允许导入 .css 和 .json 文件：' + path)
  return parts.join('/')
}

/** Write a browser-picked skin folder into the user skins root. */
async function importSkin(body) {
  const payload = body !== null && typeof body === 'object' ? body : {}
  const requestedFolder = cleanText(payload.folder, 64)
  const files = Array.isArray(payload.files) ? payload.files : []
  if (files.length === 0) throw new Error('没有收到皮肤文件')
  if (files.length > MAX_FILES) throw new Error('文件太多（上限 ' + MAX_FILES + ' 个）')
  let total = 0
  const normalized = []
  for (const file of files) {
    const path = safeFilePath(file !== null && typeof file === 'object' ? file.path : '')
    const content = file !== null && typeof file === 'object' && typeof file.content === 'string' ? file.content : ''
    const bytes = Buffer.byteLength(content, 'utf8')
    if (bytes > MAX_FILE_BYTES) throw new Error('文件太大：' + path)
    total += bytes
    if (total > MAX_TOTAL_BYTES) throw new Error('皮肤总体积太大（上限 1MB）')
    normalized.push({ path, content })
  }
  const manifestFile = normalized.find((file) => file.path.toLowerCase() === 'skin.json')
  if (manifestFile === undefined) throw new Error('皮肤文件夹根目录缺少 skin.json')
  const manifest = parseManifest(manifestFile.content, requestedFolder)
  // Always store under the manifest id so listing, selection and deletion agree.
  const folder = manifest.id
  const cssFile = normalized.find((file) => file.path === manifest.style)
  if (cssFile === undefined) throw new Error('缺少样式文件 ' + manifest.style)
  constareValidateCss(cssFile.content)

  const root = constareSkinsRoot()
  const target = join(root, folder)
  await mkdir(root, { recursive: true })
  // The count cap has to hold at import time too: without this, extra skins land
  // on disk and silently disappear from a list that truncates at the same cap.
  const existing = await readdir(root, { withFileTypes: true })
  const stored = existing.filter((entry) => entry.isDirectory() && SKIN_ID.test(entry.name))
  if (stored.length >= MAX_USER_SKINS && !stored.some((entry) => entry.name === folder)) {
    throw new Error('用户皮肤已达 ' + MAX_USER_SKINS + ' 款上限，请先删除一款再导入')
  }
  // Windows 不区分大小写：磁盘上叫 MySkin 的目录，join(root, 'myskin') 指向的正是
  // 它；而 SKIN_ID 不允许大写，所以它既不计入上限、也不会被当成同名皮肤。这次导入
  // 会把它整个换掉，先停下来让用户改名，别静默删掉一个不归这里管的目录。
  const clash = existing.find((entry) => entry.isDirectory() && entry.name !== folder && entry.name.toLowerCase() === folder)
  if (clash !== undefined) {
    throw new Error('已存在仅大小写不同的目录 ' + clash.name + '，请先改名再导入')
  }
  // Stage the files and swap the folder in at the end: a failure halfway through
  // must not leave a half-written skin where a working one used to be.
  const stamp = Date.now().toString(36)
  const staging = join(root, '.tmp-' + folder + '-' + stamp)
  // Windows 的 rename 不能覆盖已存在的目录，所以旧目录必须先挪开；但挪开不等于
  // 删：先改名成 backup 放着，等新目录就位再删。中间任何一步失败都要把旧皮肤
  // 放回去，否则一次导入失败就会把用户原来的皮肤和新皮肤一起弄丢。
  const backup = join(root, '.bak-' + folder + '-' + stamp)
  let replaced = false
  try {
    await mkdir(staging, { recursive: true })
    for (const file of normalized) {
      const destination = join(staging, ...file.path.split('/'))
      await mkdir(dirname(destination), { recursive: true })
      await writeFile(destination, file.content, 'utf8')
    }
    try {
      await rename(target, backup)
      replaced = true
    } catch (error) {
      // 首次导入时没有旧目录可挪，ENOENT 属正常；其它错误照旧抛出。
      if (error === null || typeof error !== 'object' || error.code !== 'ENOENT') throw error
    }
    try {
      await rename(staging, target)
    } catch (error) {
      if (replaced) await rename(backup, target).catch(() => {})
      throw error
    }
    if (replaced) await rm(backup, { recursive: true, force: true }).catch(() => {})
  } catch (error) {
    await rm(staging, { recursive: true, force: true }).catch(() => {})
    throw error
  }
  return {
    id: manifest.id,
    name: manifest.name,
    description: manifest.description,
    version: manifest.version,
    author: manifest.author,
    scheme: manifest.scheme,
    css: cssFile.content,
    // The real on-disk directory name. It equals manifest.id for skins written
    // by this importer, but the client deletes by folder, so always report it.
    folder,
    // 这次导入是否顶替了同名旧皮肤：client 据此提示「已覆盖」。
    replaced,
    dir: root,
  }
}

/** Minimal ZIP reader: stored (0) and deflated (8) entries, no zip64. */
export function decodeZip(buffer) {
  const buf = Buffer.isBuffer(buffer) ? buffer : Buffer.from(buffer)
  let eocd = -1
  for (let i = buf.length - 22; i >= 0 && i >= buf.length - 65557; i -= 1) {
    if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break }
  }
  if (eocd < 0) throw new Error('皮肤包不是有效的 zip 文件')
  const count = buf.readUInt16LE(eocd + 10)
  let cursor = buf.readUInt32LE(eocd + 16)
  // 中央目录把目录条目也算进 count：一个只装几款皮肤的正常 zip 同样会带一堆目录
  // 项。所以先用宽松的硬上限收条目（防炸弹），真正的 MAX_FILES 只对皮肤文件算。
  if (count === 0 || count > MAX_FILES * 8) throw new Error('皮肤包文件数量不合法')
  const entries = []
  let fileCount = 0
  for (let index = 0; index < count; index += 1) {
    if (buf.readUInt32LE(cursor) !== 0x02014b50) throw new Error('皮肤包目录结构损坏')
    const method = buf.readUInt16LE(cursor + 10)
    const compressed = buf.readUInt32LE(cursor + 20)
    const nameLength = buf.readUInt16LE(cursor + 28)
    const extraLength = buf.readUInt16LE(cursor + 30)
    const commentLength = buf.readUInt16LE(cursor + 32)
    const localOffset = buf.readUInt32LE(cursor + 42)
    const rawName = buf.slice(cursor + 46, cursor + 46 + nameLength).toString('utf8')
    cursor += 46 + nameLength + extraLength + commentLength
    if (rawName.endsWith('/')) continue
    const normalized = rawName.replace(/\\/g, '/')
    // 预览图 / README 这类非皮肤文件不参与导入，也不该被解压或计入 256KB 单文件上限：
    // 一个 300KB 的 preview.png 曾让 deflate 抛 RangeError、整包导入失败。
    if (!ALLOWED_FILE.test(normalized)) {
      entries.push({ path: normalized, content: null, skipped: true })
      continue
    }
    if (fileCount >= MAX_FILES) throw new Error('皮肤包文件数量不合法')
    fileCount += 1
    if (buf.readUInt32LE(localOffset) !== 0x04034b50) throw new Error('皮肤包文件头损坏')
    const localNameLength = buf.readUInt16LE(localOffset + 26)
    const localExtraLength = buf.readUInt16LE(localOffset + 28)
    const start = localOffset + 30 + localNameLength + localExtraLength
    const data = buf.slice(start, start + compressed)
    let content
    if (method === 0) content = data
    // Cap the inflated size: a 2 MB package can otherwise expand to gigabytes.
    else if (method === 8) {
      try {
        content = inflateRawSync(data, { maxOutputLength: MAX_FILE_BYTES + 1 })
      } catch (error) {
        const tooLarge = error !== null && typeof error === 'object'
          && (error.code === 'ERR_BUFFER_TOO_LARGE' || /Cannot create a Buffer larger/i.test(String(error.message || '')))
        if (tooLarge) throw new Error('文件太大：' + normalized)
        throw new Error('皮肤包不是有效的 zip 文件')
      }
    } else throw new Error('皮肤包使用了不支持的压缩方式')
    entries.push({ path: normalized, content })
  }
  return entries
}

function slugify(value) {
  const slug = String(value || '')
    .toLowerCase()
    .replace(/\.[a-z0-9]+$/i, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64)
  return slug
}

/** ZIP 内的目录前缀（外层容器名）允许空格 / 中文；只拒绝空段、. / .. 和 Windows 保留字符。 */
const UNSAFE_ZIP_SEGMENT = /[\\:*?"<>|\u0000-\u001f]/
function isSafeZipPrefix(prefix) {
  if (prefix === '') return true
  return prefix.split('/').every((seg) => seg !== '' && seg !== '.' && seg !== '..' && !UNSAFE_ZIP_SEGMENT.test(seg))
}

/** Import one zip/dshskin package that contains one or more skin folders. */
async function importSkinPackage(buffer, fileName) {
  const entries = decodeZip(buffer)
  if (entries.length === 0) throw new Error('皮肤包是空的')
  let total = 0
  let skipped = 0
  const groups = new Map()
  for (const entry of entries) {
    // 皮肤包就是一个普通 zip：里面常带 README、预览图、macOS 的资源分叉文件，
    // 宿主从不存这些。文件夹导入已经在 client 侧跳过并计数，这里同样跳过计数。
    if (entry.skipped === true || !ALLOWED_FILE.test(entry.path)) { skipped += 1; continue }
    const rawPath = String(entry.path || '').replace(/\\/g, '/')
    const segments = rawPath.split('/')
    if (rawPath === '' || rawPath.startsWith('/') || segments.some((seg) => seg === '' || seg === '.' || seg === '..')) {
      throw new Error('文件路径不安全：' + rawPath)
    }
    const prefix = segments.slice(0, -1).join('/')
    // 外层容器目录只是分组名（最终目录取 manifest.id / slugify），允许空格和中文；
    // 但包内相对文件名仍按 safeFilePath 的 ASCII 规则校验。以前对整条路径逐段按
    // FILE_SEGMENT 校验，`My Skin/skin.json` 会整包失败。
    if (!isSafeZipPrefix(prefix)) throw new Error('文件路径不安全：' + rawPath)
    const relativePath = safeFilePath(segments[segments.length - 1])
    const path = prefix === '' ? relativePath : prefix + '/' + relativePath
    if (Buffer.byteLength(entry.content, 'utf8') > MAX_FILE_BYTES) throw new Error('文件太大：' + path)
    total += entry.content.length
    if (total > MAX_TOTAL_BYTES) throw new Error('皮肤包解压后太大（上限 1MB）')
    if (!groups.has(prefix)) groups.set(prefix, [])
    groups.get(prefix).push({ path: relativePath, content: entry.content.toString('utf8') })
  }
  const roots = Array.from(groups.keys()).filter((prefix) => {
    const files = groups.get(prefix)
    return files.some((file) => file.path.toLowerCase() === 'skin.json')
  })
  const candidates = roots.length > 0 ? roots : ['']
  const imported = []
  const failed = []
  for (const prefix of candidates) {
    const files = groups.get(prefix)
    if (files === undefined) continue
    // 一个候选皮肤失败不能连累已经落盘的其它皮肤：逐个 try/catch，把原因记进
    // failed 后继续下一个，最后一起返回。
    try {
      const manifestFile = files.find((file) => file.path.toLowerCase() === 'skin.json')
      if (manifestFile === undefined) throw new Error('皮肤包里缺少 skin.json')
      let manifest
      try { manifest = JSON.parse(manifestFile.content) } catch { throw new Error('skin.json 不是合法的 JSON') }
      const rawId = manifest !== null && typeof manifest === 'object' && !Array.isArray(manifest) && typeof manifest.id === 'string' ? manifest.id : ''
      const folder = SKIN_ID.test(rawId)
        ? rawId
        : slugify(prefix !== '' ? prefix.split('/').pop() : fileName)
      if (!SKIN_ID.test(folder)) throw new Error('无法从皮肤包得到合法文件夹名，请把 skin.json 的 id 写成小写字母/数字/短横线')
      // parseManifest re-derives the id from skin.json and refuses a bad one, so a
      // package whose id is "My Skin" must lose that field before it is imported.
      const filesForImport = SKIN_ID.test(rawId)
        ? files
        : [{ path: 'skin.json', content: JSON.stringify(Object.assign({}, manifest, { id: folder })) }]
          .concat(files.filter((file) => file.path.toLowerCase() !== 'skin.json'))
      imported.push(await importSkin({ folder, files: filesForImport }))
    } catch (error) {
      failed.push({
        folder: prefix !== '' ? prefix.split('/').pop() : fileName,
        error: error instanceof Error ? error.message : String(error),
      })
    }
  }
  if (imported.length === 0) {
    // 一款都没导进来就不能回 200：现有 client 只看 ok，会把空 imported 当成功，
    // 提示「已导入「」」。所以这里仍然抛错走 400，并把每个候选的失败原因带上。
    throw new Error(failed.length > 0
      ? '皮肤包里的皮肤都导入失败：' + failed.map((item) => item.folder + '（' + item.error + '）').join('；')
      : '皮肤包里没有可导入的皮肤')
  }
  return { imported, failed, count: imported.length, skipped }
}
/**
 * 一个安全的单段目录名：没有路径分隔符、没有 Windows 保留字符、没有控制字符，
 * 不是 `.` / `..`，也不是系统设备名。它只保证 `join(root, name)` 一定落在
 * 皮肤根目录里，不保证这个名字好看。
 */
const SAFE_FOLDER = /^[^\/\\:*?"<>|\u0000-\u001f]+$/
const isSafeFolderName = (name) => (
  name !== '' && name !== '.' && name !== '..' && SAFE_FOLDER.test(name) && !WINDOWS_DEVICE.test(name)
)

/** Delete one user skin by folder id. The name must stay inside the root. */
async function deleteSkin(body) {
  const payload = body !== null && typeof body === 'object' ? body : {}
  // `folder` is the real directory name reported by listSkins; `id` is only the
  // manifest id, which may differ (hand-made folder, renamed directory), so the
  // folder wins whenever the client sends both. Do NOT trim or truncate here:
  // invalid-name folders are listed/deletable too, and `" foo"` must not become
  // `"foo"` (deleting the wrong folder) while a 70-char folder must still match.
  const rawFolder = payload.folder !== undefined ? payload.folder : payload.id
  const folder = typeof rawFolder === 'string' ? rawFolder : ''
  // 目录名不再要求符合 SKIN_ID：listSkins 会把名字不合规的目录列进「读取失败」，如果
  // 删除也要求 SKIN_ID，这些目录在界面里就永远删不掉（导入时目录名又只能是 manifest.id，
  // 所以它们只可能来自用户手工放进去的文件夹）。能不能删交给下面的「是目录 + 里面有
  // skin.json」判断，名字只负责别跳出皮肤根目录。
  if (!isSafeFolderName(folder)) throw new Error('皮肤 id 不合法')
  const target = join(constareSkinsRoot(), folder)
  // 只删认得出来的东西：目标必须是一个目录，而且里面有一个 skin.json。只看它在不在、
  // 是不是普通文件，不看内容——manifest 写坏或超大的皮肤本来就该能删掉，否则它会永远
  // 卡在列表的「读取失败」里。否则一个拼错的 id 就能删掉皮肤目录里的任意文件夹，而且
  // 空删也报成功。目标目录根本不存在不算错误（removed: false）。
  let targetEntry
  try {
    targetEntry = await lstat(target)
  } catch (error) {
    if (error !== null && typeof error === 'object' && error.code === 'ENOENT') return { id: folder, removed: false }
    throw new Error('目标不是皮肤目录（读不到目录）：' + folder)
  }
  if (!targetEntry.isDirectory()) throw new Error('目标不是皮肤目录（不是文件夹）：' + folder)
  let manifestEntry
  try {
    manifestEntry = await lstat(join(target, 'skin.json'))
  } catch (error) {
    if (error !== null && typeof error === 'object' && error.code === 'ENOENT') {
      throw new Error('目标不是皮肤目录（缺少 skin.json）：' + folder)
    }
    throw new Error('目标不是皮肤目录（读不到 skin.json）：' + folder)
  }
  if (!manifestEntry.isFile()) throw new Error('目标不是皮肤目录（skin.json 不是普通文件）：' + folder)
  await rm(target, { recursive: true, force: true })
  return { id: folder, removed: true }
}

/** Quote one literal PowerShell string (single quotes are the safe literal form). */
function powershellQuote(value) {
  return "'" + String(value).replace(/'/g, "''") + "'"
}

/**
 * Windows-only restart helper (the macOS path lives in restart-macos.js).
 * It only kills this DSH instance.
 *
 * Do not spawn the helper with Node's `detached`: on Windows it is still a
 * descendant of the DSH process, so the helper's own `taskkill /T` kills the
 * helper before it can start DSH again (the first 0.0.80 attempt closed the app
 * but never reopened it). Win32_Process.Create runs the helper from WmiPrvSE,
 * outside the DSH process tree.
 */
async function restartDshProcessWindows(dryRun = false) {
  const localAppData = process.env.LOCALAPPDATA || join(homedir(), 'AppData', 'Local')
  const script = join(localAppData, 'dsh-restart', 'restart_dsh.pyw')
  if (!existsSync(script)) throw new Error('找不到重启脚本：' + script)
  const candidates = [
    join(localAppData, 'Programs', 'Python', 'Python313', 'pythonw.exe'),
    'pythonw.exe',
  ]
  const pythonw = candidates.find((candidate) => candidate === 'pythonw.exe' || existsSync(candidate))
  const commandLine = `"${pythonw}" "${script}" ${dryRun ? '--dry-run' : '--auto'}`
  const ps = '$ErrorActionPreference = "Stop"; '
    + '$p = Invoke-CimMethod -ClassName Win32_Process -MethodName Create -Arguments @{CommandLine = '
    + powershellQuote(commandLine) + '}; '
    + 'if ($p.ReturnValue -ne 0) { throw ("Win32_Process.Create returned " + $p.ReturnValue) }; '
    + 'Write-Output ("created=" + $p.ProcessId)'
  const systemRoot = process.env.SystemRoot || 'C:\\Windows'
  const powershellCandidates = [
    join(systemRoot, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe'),
    'powershell.exe',
  ]
  const powershell = powershellCandidates.find((candidate) => candidate === 'powershell.exe' || existsSync(candidate))
  const wmiLog = join(localAppData, 'dsh-restart', 'last-wmi.log')
  const writeWmiLog = (text) => {
    try {
      appendFileSync(wmiLog, `${new Date().toISOString()} ${text}\n`, 'utf8')
    } catch {
      // Diagnostics must never block the actual restart.
    }
  }
  writeWmiLog(`begin powershell=${powershell} script=${script}`)
  try {
    // 用 execFile 而不是 execFileSync：WMI 可能要几秒才回话，同步等待会把宿主事件
    // 循环整段卡住（最多 15 秒），期间所有路由都停摆。参数与 15 秒超时保持不变。
    const output = await new Promise((resolveRun, rejectRun) => {
      execFile(powershell, [
        '-NoLogo', '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', ps,
      ], {
        windowsHide: true,
        timeout: 15000,
        encoding: 'utf8',
      }, (error, stdout, stderr) => {
        if (error) {
          // 与 execFileSync 的行为对齐：把 stderr 挂到 error 上，下面的错误分支不用改。
          error.stderr = stderr
          rejectRun(error)
          return
        }
        resolveRun(stdout)
      })
    })
    const text = String(output || '').trim()
    writeWmiLog(`ok ${text}`)
    return text
  } catch (error) {
    const stderr = error && error.stderr ? String(error.stderr).trim() : ''
    const detail = stderr || (error && error.message ? error.message : String(error))
    writeWmiLog(`error ${detail}`)
    throw new Error('WMI 重启调用失败：' + detail.slice(0, 500))
  }
}

/**
 * Platform dispatcher for the RESTART_PATH route. macOS uses the isolated
 * module restart-macos.js; Windows keeps the unchanged WMI / restart_dsh.pyw
 * helper above.
 */
async function restartDshProcess(dryRun = false) {
  if (process.platform === 'darwin') return restartDshProcessMac(dryRun)
  return restartDshProcessWindows(dryRun)
}

/**
 * Can this host restart DSH at all?
 *
 * Windows shells out to PowerShell + WMI and needs the desktop installer's
 * helper script; macOS uses the native helper in restart-macos.js. On any
 * other platform, or in a session where the helper was never installed, the
 * request could only fail — so the settings page asks first and, when the
 * answer is no, tells the user to restart by hand instead of firing it.
 */
function restartSupport() {
  if (process.platform === 'darwin') {
    const target = macRestartTargets()
    if (!target.available) return { available: false, reason: target.reason }
    return {
      available: true,
      reason: '',
      platform: 'darwin',
      appPath: target.appPath,
      mainPid: target.mainPid,
      hostPid: target.hostPid,
    }
  }
  if (process.platform !== 'win32') {
    return { available: false, reason: '当前不是 Windows / macOS 桌面端' }
  }
  const localAppData = process.env.LOCALAPPDATA || join(homedir(), 'AppData', 'Local')
  const script = join(localAppData, 'dsh-restart', 'restart_dsh.pyw')
  if (!existsSync(script)) {
    return { available: false, reason: '没有找到重启脚本 ' + script }
  }
  return { available: true, reason: '', platform: 'win32' }
}

/** Hand one directory to the desktop file manager; resolves once it really started. */
function revealDirectory(directory) {
  const command = process.platform === 'win32' ? 'explorer.exe'
    : process.platform === 'darwin' ? 'open' : 'xdg-open'
  return new Promise((resolveReveal, rejectReveal) => {
    let child
    try {
      child = spawn(command, [directory], { detached: true, stdio: 'ignore' })
    } catch (error) {
      console.warn('[dsh-model-deck] 打开皮肤目录失败', error)
      rejectReveal(error)
      return
    }
    // 以前 spawn 完就立刻回 200，资源管理器起没起来根本不知道。现在等 spawn / error
    // 事件再决定，失败让路由回 500。
    child.once('error', (error) => {
      console.warn('[dsh-model-deck] 打开皮肤目录失败', error)
      rejectReveal(error)
    })
    child.once('spawn', () => {
      child.unref()
      resolveReveal()
    })
  })
}

function jsonResponse(value, status = 200) {
  return Response.json(value, { status, headers: { 'cache-control': 'no-store' } })
}

async function readJson(request) {
  // 请求体是 JSON：引号、换行在编码后都会翻倍，一份正好 1MB 的皮肤到线上就是
  // 2MB 上下。原来的 1MB+16KB 上限会把合法皮肤判成「请求体太大」；单文件与总量
  // 上限在解析之后照旧生效。
  const bodyLimit = MAX_TOTAL_BYTES * 2 + 64 * 1024
  const declared = Number(request.headers.get('content-length') || '')
  if (Number.isFinite(declared) && declared > bodyLimit) throw new Error('请求体太大')
  const text = await request.text()
  if (Buffer.byteLength(text, 'utf8') > bodyLimit) throw new Error('请求体太大')
  try {
    return JSON.parse(text)
  } catch {
    throw new Error('请求体不是合法的 JSON')
  }
}

/** Run one handler, turning thrown messages into a 400 the settings page shows. */
async function constareGuarded(handler) {
  try {
    return jsonResponse({ ok: true, ...(await handler()) })
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    return jsonResponse({ ok: false, error: message }, 400)
  }
}

/**
 * The built client bundle this package serves, and how often we look for a new one.
 *
 * The host serves plugin bundles with a one-year immutable cache, keyed by a
 * revision computed from the file's mtime/ctime/size. Only the host's own client
 * HMR watch bumps that revision, and that watch does not follow our snapshot
 * junction, so an edited `client.js` used to reach the browser only after a full
 * restart. Asking the registry ourselves fixes exactly that: `rebuilt()` re-reads
 * the file, publishes a new revision and pushes a `rebuilt` event to open pages.
 */
const CLIENT_BUNDLE_ID = 'dsh-model-deck'
const CLIENT_BUNDLE_FILE = fileURLToPath(new URL('./client.js', import.meta.url))
const CLIENT_POLL_MS = 500


/** Republish our client bundle whenever the built file on disk changes. */
export function watchClientBundle(ctx) {
  ctx.inject(['clientModules'], (scoped) => {
    const registry = scoped.clientModules
    if (registry === undefined || typeof registry.rebuilt !== 'function') return
    const sample = async () => {
      try {
        const info = await stat(CLIENT_BUNDLE_FILE)
        return `${info.size}:${info.mtimeMs}`
      } catch {
        return ''
      }
    }
    scoped.effect(() => {
      let live = true
      let seen = ''
      let busy = false
      void sample().then((value) => {
        // The bundle may have changed while this plugin was not watching (fresh
        // install, snapshot switched, or a reload of the host half). Recompute
        // the revision once so the next page load is guaranteed to see the
        // bytes that are on disk right now. Only remember seen after rebuilt()
        // succeeds, otherwise a transient failure would skip every later retry.
        try {
          registry.rebuilt(CLIENT_BUNDLE_ID)
          seen = value
        } catch (error) {
          // A missing artifact is not fatal: next tick retries.
        }
      })
      const timer = setInterval(() => {
        if (busy || !live) return
        busy = true
        void sample()
          .then((value) => {
            if (!live || value === '' || value === seen) return
            try {
              registry.rebuilt(CLIENT_BUNDLE_ID)
              seen = value
            } catch (error) {
              // A malformed bundle must not kill the poll: keep seen old so the
              // next tick retries the same revision.
            }
          })
          .catch(() => {
            // A malformed bundle must not kill the poll: the next tick retries.
          })
          .finally(() => {
            busy = false
          })
      }, CLIENT_POLL_MS)
      return () => {
        live = false
        clearInterval(timer)
      }
    }, 'model-deck: client bundle revision')
  })
}

export function apply(ctx) {
  // Optional nicety: a missing client registry must never cost the user the
  // settings page, so the bridge degrades silently.
  try {
    watchClientBundle(ctx)
  } catch {
    // Host without a client-modules service: edits just need a restart, as before.
  }
  // 记忆窗口大小：把启动脚本塞进 index 注入表，页面首帧之前就把尺寸还原掉。
  // 没有这个钩子的宿主上功能自动降级（设置页那一行照常，但不还原尺寸）。
  try {
    if (typeof ctx.on === 'function') {
      ctx.on('webserver/index-inject', (table) => {
        table.push({ kind: 'script', placement: 'body', text: WINDOW_BOOT_SCRIPT })
      })
    }
  } catch {
    // 钩子形状变了：不能因此让整个插件加载失败。
  }
  ctx.effect(() => {
    const routes = [
      // Existing button: open the folder in Explorer/Finder.
      {
        path: OPEN_SKINS_PATH,
        methods: ['POST'],
        requestBody: 'buffered',
        fetch: async () => {
          const directory = constareSkinsRoot()
          try {
            await mkdir(directory, { recursive: true })
          } catch (error) {
            return jsonResponse({ ok: false, reason: 'mkdir-failed' }, 500)
          }
          try {
            await revealDirectory(directory)
          } catch (error) {
            return jsonResponse({ ok: false, reason: 'reveal-failed' }, 500)
          }
          return jsonResponse({ ok: true, path: directory })
        },
      },
      // List installed user skins (manifest + CSS text).
      {
        path: SKINS_LIST_PATH,
        methods: ['GET'],
        requestBody: 'buffered',
        fetch: async () => constareGuarded(() => listSkins()),
      },
      // Import one browser-picked folder.
      {
        path: SKINS_IMPORT_PATH,
        methods: ['POST'],
        requestBody: 'buffered',
        fetch: async (request) => constareGuarded(async () => importSkin(await readJson(request))),
      },
      // Import one zip/dshskin package (one or more skins).
      {
        path: SKINS_IMPORT_PACKAGE_PATH,
        methods: ['POST'],
        requestBody: 'buffered',
        fetch: async (request) => constareGuarded(async () => {
          const url = new URL(request.url, 'http://localhost')
          const fileName = cleanText(url.searchParams.get('name'), 120)
          // 先看声明的 content-length：这一条只保护本路由（皮肤包上限 2MB），让超限
          // 请求在 arrayBuffer() 之前就失败。声明值可以撒谎，所以真正拦住超大请求体
          // 的是宿主连接桥自己的请求体上限，不是这里。
          const declared = Number(request.headers.get('content-length') || '')
          if (Number.isFinite(declared) && declared > MAX_PACKAGE_BYTES) throw new Error('皮肤包太大（上限 2MB）')
          const buffer = Buffer.from(await request.arrayBuffer())
          if (buffer.length === 0) throw new Error('没有收到皮肤包')
          if (buffer.length > MAX_PACKAGE_BYTES) throw new Error('皮肤包太大（上限 2MB）')
          return importSkinPackage(buffer, fileName)
        }),
      },
      // Delete one user skin.
      {
        path: SKINS_DELETE_PATH,
        methods: ['POST'],
        requestBody: 'buffered',
        fetch: async (request) => constareGuarded(async () => deleteSkin(await readJson(request))),
      },
      // Restart this DSH desktop instance (Windows helper script / native macOS helper).
      {
        path: RESTART_PATH,
        methods: ['POST'],
        requestBody: 'buffered',
        fetch: async (request) => constareGuarded(async () => {
          const url = new URL(request.url, 'http://localhost')
          // 先问「能不能重启」：不能就直说，别让设置页把注定失败的请求发出去。
          if (url.searchParams.get('probe') === '1') return restartSupport()
          const support = restartSupport()
          if (!support.available) throw new Error(support.reason)
          const dryRun = url.searchParams.get('dry') === '1'
          const detail = await restartDshProcess(dryRun)
          return {
            restarted: !dryRun,
            dry: dryRun,
            platform: process.platform,
            detail: detail.slice(0, 500),
            wmi: detail.slice(0, 200),
          }
        }),
      },
    ]
    // 逐条注册：数组字面量里六次 register 是连着求值的，第 4 条抛错时前 3 条已经
    // 注册在宿主上，而 effect 又没返回清理函数，于是它们永久泄漏，之后每次 reload
    // 都会撞上「路径已注册」。改成循环后，任一条失败都先把已注册的退掉再抛。
    const disposers = []
    try {
      for (const route of routes) {
        disposers.push(ctx.connection.fetch.register(route))
      }
    } catch (error) {
      for (const dispose of disposers) {
        if (typeof dispose === 'function') dispose()
      }
      throw error
    }
    return () => {
      for (const dispose of disposers) {
        if (typeof dispose === 'function') dispose()
      }
    }
  }, 'model-deck: user skins routes')
}
