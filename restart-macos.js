/**
 * dsh-model-deck · macOS 专用的「重启 DSH」实现（与 Windows 完全分离）
 *
 * 2026-12-17 从 Mac 上 DSH 实测通过的实现抽出来独立成文件：
 *   - Windows 的重启逻辑（WMI / restart_dsh.pyw）仍留在 index.js，入口与行为不动；
 *   - macOS 的目标解析、helper 脚本、detached 启动都在这里；
 *   - index.js 只在 process.platform === 'darwin' 时调用这里的导出；
 *     静态 import 只加载函数定义，Windows 上没有任何副作用。
 *
 * 重要（Mac 实测踩坑）：helper 经 /usr/bin/open 拉起新 App 时必须清理环境变量，
 * 不能把 ELECTRON_RUN_AS_NODE / NODE_CHANNEL_FD / DSH_* 传给新 App，否则新进程会
 * 以 Node 模式启动、没有窗口。脚本里的 clean_env_launch 就是为此保留的，不要改回去。
 */

import { execFile, execFileSync, spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { chmod, mkdir, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join, resolve } from 'node:path'

/** 与 index.js 的 dshHome() 同一规则（DSH_HOME 优先，否则 ~/.dsh）。 */
function macDshHome() {
  const configured = process.env.DSH_HOME
  if (typeof configured === 'string' && configured.trim() !== '') return resolve(configured)
  return join(homedir(), '.dsh')
}

/**
 * macOS restart helper script. It runs detached in its own session so it
 * survives the host/main process being terminated, waits briefly for the HTTP
 * response to reach the renderer, then terminates the Electron main process
 * (SIGTERM first, SIGKILL fallback), the DSH host process if still alive, and
 * reopens the same .app bundle with `open -n -a`.
 *
 * Args: [--dry-run] <mainPid> <hostPid> <appPath> <logFile>
 */
export const MAC_RESTART_SCRIPT = [
  '#!/bin/sh',
  '# Restart DeepSeek Harness on macOS (helper launched by dsh-model-deck).',
  '# Usage: restart-dsh-macos.sh [--dry-run] <mainPid> <hostPid> <appPath> <logFile> <execPath>',
  'set -u',
  'umask 077',
  '',
  'DRY_RUN=0',
  'if [ "${1:-}" = "--dry-run" ]; then',
  '  DRY_RUN=1',
  '  shift',
  'fi',
  'MAIN_PID="${1:-}"',
  'HOST_PID="${2:-}"',
  'APP_PATH="${3:-}"',
  'LOG_FILE="${4:-}"',
  'EXEC_PATH="${5:-}"',
  '',
  'START_EPOCH="$(date +%s)"',
  'elapsed() {',
  '  printf \'%ss\' "$(( $(date +%s) - START_EPOCH ))"',
  '}',
  'log() {',
  '  printf \'%s %s\\n\' "$(date \'+%Y-%m-%dT%H:%M:%S%z\' 2>/dev/null || date)" "$*" >> "$LOG_FILE" 2>/dev/null || true',
  '}',
  '',
  'case "$MAIN_PID" in',
  '  \'\'|*[!0-9]*) echo "invalid main pid" >&2; exit 2 ;;',
  'esac',
  'case "$HOST_PID" in',
  '  \'\'|*[!0-9]*) HOST_PID="" ;;',
  'esac',
  'if [ -z "$APP_PATH" ] || [ ! -d "$APP_PATH" ]; then',
  '  echo "app bundle not found: $APP_PATH" >&2',
  '  exit 2',
  'fi',
  'if [ -z "$EXEC_PATH" ]; then',
  '  EXEC_NAME="$(/usr/libexec/PlistBuddy -c \'Print :CFBundleExecutable\' "$APP_PATH/Contents/Info.plist" 2>/dev/null || true)"',
  '  if [ -n "$EXEC_NAME" ]; then',
  '    EXEC_PATH="$APP_PATH/Contents/MacOS/$EXEC_NAME"',
  '  fi',
  'fi',
  'if [ -z "$LOG_FILE" ]; then',
  '  echo "missing log file" >&2',
  '  exit 2',
  'fi',
  '',
  '# Keep the append-only diagnostic log bounded: rotate to the last 400 lines',
  '# once it exceeds 256 KiB.',
  'if [ -f "$LOG_FILE" ]; then',
  '  SIZE="$(wc -c < "$LOG_FILE" 2>/dev/null | tr -d \' \')"',
  '  case "$SIZE" in \'\'|*[!0-9]*) SIZE=0 ;; esac',
  '  if [ "$SIZE" -gt 262144 ]; then',
  '    tail -n 400 "$LOG_FILE" > "$LOG_FILE.tmp" 2>/dev/null && mv "$LOG_FILE.tmp" "$LOG_FILE"',
  '  fi',
  '  chmod 600 "$LOG_FILE" 2>/dev/null || true',
  'fi',
  '',
  'log "=== run helper=$$ ==="',
  'log "begin dry=$DRY_RUN main=$MAIN_PID host=$HOST_PID app=$APP_PATH exec=$EXEC_PATH"',
  'if [ "$DRY_RUN" = "1" ]; then',
  '  log "dry-run: would terminate DSH (main $MAIN_PID) and reopen $APP_PATH with open -a"',
  '  echo "dry-run main=$MAIN_PID host=$HOST_PID app=$APP_PATH"',
  '  exit 0',
  'fi',
  '',
  '# Give the HTTP response a moment to reach the renderer before we terminate the app.',
  'sleep 1',
  '',
  'if kill -0 "$MAIN_PID" 2>/dev/null; then',
  '  log "sending SIGTERM to main pid $MAIN_PID (elapsed $(elapsed))"',
  '  kill -TERM "$MAIN_PID" 2>/dev/null || true',
  'fi',
  'WAIT=0',
  'while kill -0 "$MAIN_PID" 2>/dev/null && [ "$WAIT" -lt 20 ]; do',
  '  sleep 0.25',
  '  WAIT=$((WAIT + 1))',
  'done',
  'if kill -0 "$MAIN_PID" 2>/dev/null; then',
  '  log "main pid $MAIN_PID still alive after ${WAIT}x0.25s; sending SIGKILL (elapsed $(elapsed))"',
  '  kill -KILL "-$MAIN_PID" 2>/dev/null || kill -KILL "$MAIN_PID" 2>/dev/null || true',
  '  sleep 0.5',
  '  if kill -0 "$MAIN_PID" 2>/dev/null; then',
  '    log "WARN: main pid $MAIN_PID survived SIGKILL (elapsed $(elapsed))"',
  '  else',
  '    log "main pid $MAIN_PID gone after SIGKILL (elapsed $(elapsed))"',
  '  fi',
  'else',
  '  log "main pid $MAIN_PID exited after SIGTERM (elapsed $(elapsed))"',
  'fi',
  '',
  'if [ -n "$HOST_PID" ]; then',
  '  if kill -0 "$HOST_PID" 2>/dev/null; then',
  '    log "host pid $HOST_PID still alive; sending SIGTERM (elapsed $(elapsed))"',
  '    kill -TERM "$HOST_PID" 2>/dev/null || true',
  '    WAIT=0',
  '    while kill -0 "$HOST_PID" 2>/dev/null && [ "$WAIT" -lt 8 ]; do',
  '      sleep 0.25',
  '      WAIT=$((WAIT + 1))',
  '    done',
  '    if kill -0 "$HOST_PID" 2>/dev/null; then',
  '      log "host pid $HOST_PID still alive; sending SIGKILL (elapsed $(elapsed))"',
  '      kill -KILL "$HOST_PID" 2>/dev/null || true',
  '      sleep 0.25',
  '    fi',
  '    if kill -0 "$HOST_PID" 2>/dev/null; then',
  '      log "WARN: host pid $HOST_PID survived SIGKILL (elapsed $(elapsed))"',
  '    else',
  '      log "host pid $HOST_PID gone (elapsed $(elapsed))"',
  '    fi',
  '  else',
  '    log "host pid $HOST_PID already gone (elapsed $(elapsed))"',
  '  fi',
  'fi',
  '',
  '# If the old Electron process was killed before its ProcessSingleton cleanup',
  '# ran, a lock symlink may still name the dead pid. Remove only locks that',
  '# point at the pid we just terminated.',
  'for lock in "$HOME/Library/Application Support"/*/SingletonLock "$HOME/Library/Application Support"/*/*/SingletonLock; do',
  '  [ -L "$lock" ] || continue',
  '  target="$(readlink "$lock" 2>/dev/null || true)"',
  '  case "$target" in',
  '    *-"$MAIN_PID")',
  '      dir="$(dirname "$lock")"',
  '      log "removing stale Electron singleton files in $dir (target $target)"',
  '      rm -f "$dir/SingletonLock" "$dir/SingletonSocket" "$dir/SingletonCookie"',
  '      ;;',
  '  esac',
  'done',
  '',
  '# Let the single-instance lock and the old process group settle.',
  'sleep 0.8',
  '',
  '# Is a main app process (exact executable, no arguments) running besides the',
  '# one we just killed? Bridge/host helper processes carry arguments and do not',
  '# match; helper apps use different bundle executables.',
  'find_main_pid() {',
  '  /bin/ps -axo pid=,command= | while read -r pid cmd; do',
  '    if [ "$cmd" = "$EXEC_PATH" ] && [ "$pid" != "$MAIN_PID" ]; then',
  '      echo "$pid"',
  '      break',
  '    fi',
  '  done',
  '}',
  '',
  'wait_for_main() {',
  '  ticks="$1"',
  '  n=0',
  '  while [ "$n" -lt "$ticks" ]; do',
  '    pid="$(find_main_pid)"',
  '    if [ -n "$pid" ]; then',
  '      # Require the new main process to stay alive briefly; a mis-launched',
  '      # (e.g. Node-mode) instance exits in ~100ms and must not count.',
  '      sleep 1.5',
  '      if kill -0 "$pid" 2>/dev/null; then',
  '        echo "$pid"',
  '        return 0',
  '      fi',
  '      log "ignored transient main pid $pid (exited within 1.5s, elapsed $(elapsed))"',
  '    fi',
  '    sleep 0.25',
  '    n=$((n + 1))',
  '  done',
  '  return 1',
  '}',
  '',
  '# The helper is a child of the DSH host, whose environment contains',
  '# ELECTRON_RUN_AS_NODE=1 and NODE_CHANNEL_FD (the host runs as Electron in',
  '# Node mode). macOS `open` forwards its environment to the launched app, so',
  '# launching with the inherited environment makes the new DSH run in Node mode',
  '# and exit immediately without a window. Always launch with a clean env.',
  'clean_env_launch() {',
  '  /usr/bin/env -i \\',
  '    "HOME=$HOME" \\',
  '    "USER=${USER:-$(/usr/bin/id -un)}" \\',
  '    "LOGNAME=${LOGNAME:-$(/usr/bin/id -un)}" \\',
  '    "PATH=/usr/bin:/bin:/usr/sbin:/sbin" \\',
  '    "TMPDIR=${TMPDIR:-/tmp}" \\',
  '    "SHELL=${SHELL:-/bin/sh}" \\',
  '    "LANG=${LANG:-en_US.UTF-8}" \\',
  '    "$@"',
  '}',
  '',
  '# 1) Normal LaunchServices launch, exactly like clicking the app icon.',
  'log "launching: open -a $APP_PATH (elapsed $(elapsed))"',
  'if clean_env_launch /usr/bin/open -a "$APP_PATH" >> "$LOG_FILE" 2>&1; then',
  '  log "open -a exit=0 (elapsed $(elapsed))"',
  'else',
  '  log "open -a returned nonzero (elapsed $(elapsed))"',
  'fi',
  'NEW_PID="$(wait_for_main 8 || true)"',
  'if [ -n "$NEW_PID" ]; then',
  '  log "relaunch confirmed: main pid $NEW_PID (alive 1.5s, elapsed $(elapsed))"',
  '  log "done (elapsed $(elapsed))"',
  '  exit 0',
  'fi',
  '',
  '# 2) Retry once after a short pause in case LaunchServices was still settling.',
  'log "relaunch not seen yet; retrying open -a (elapsed $(elapsed))"',
  'sleep 1',
  'if clean_env_launch /usr/bin/open -a "$APP_PATH" >> "$LOG_FILE" 2>&1; then',
  '  log "open -a retry exit=0 (elapsed $(elapsed))"',
  'else',
  '  log "open -a retry returned nonzero (elapsed $(elapsed))"',
  'fi',
  'NEW_PID="$(wait_for_main 8 || true)"',
  'if [ -n "$NEW_PID" ]; then',
  '  log "relaunch confirmed after retry: main pid $NEW_PID (alive 1.5s, elapsed $(elapsed))"',
  '  log "done (elapsed $(elapsed))"',
  '  exit 0',
  'fi',
  '',
  '# 3) Fallback: execute the bundle binary directly in the background.',
  'if [ -n "$EXEC_PATH" ] && [ -x "$EXEC_PATH" ]; then',
  '  log "falling back to direct exec: $EXEC_PATH (elapsed $(elapsed))"',
  '  nohup /usr/bin/env -i \\',
  '    "HOME=$HOME" \\',
  '    "USER=${USER:-$(/usr/bin/id -un)}" \\',
  '    "LOGNAME=${LOGNAME:-$(/usr/bin/id -un)}" \\',
  '    "PATH=/usr/bin:/bin:/usr/sbin:/sbin" \\',
  '    "TMPDIR=${TMPDIR:-/tmp}" \\',
  '    "SHELL=${SHELL:-/bin/sh}" \\',
  '    "LANG=${LANG:-en_US.UTF-8}" \\',
  '    "$EXEC_PATH" >/dev/null 2>&1 &',
  '  NEW_PID="$(wait_for_main 16 || true)"',
  '  if [ -n "$NEW_PID" ]; then',
  '    log "relaunch confirmed via direct exec: main pid $NEW_PID (alive 1.5s, elapsed $(elapsed))"',
  '    clean_env_launch /usr/bin/open -a "$APP_PATH" >> "$LOG_FILE" 2>&1 || true',
  '    log "done (elapsed $(elapsed))"',
  '    exit 0',
  '  fi',
  'fi',
  '',
  '# 4) Last resort: open -n -a (new LaunchServices instance).',
  'log "direct exec did not show a main process; trying open -n -a as last resort (elapsed $(elapsed))"',
  'if clean_env_launch /usr/bin/open -n -a "$APP_PATH" >> "$LOG_FILE" 2>&1; then',
  '  log "open -n -a exit=0 (elapsed $(elapsed))"',
  'else',
  '  log "open -n -a returned nonzero (elapsed $(elapsed))"',
  'fi',
  'NEW_PID="$(wait_for_main 8 || true)"',
  'if [ -n "$NEW_PID" ]; then',
  '  log "relaunch confirmed via open -n -a: main pid $NEW_PID (alive 1.5s, elapsed $(elapsed))"',
  '  log "done (elapsed $(elapsed))"',
  '  exit 0',
  'fi',
  '',
  'log "ERROR: relaunch could not be confirmed (elapsed $(elapsed))"',
  'exit 1',
].join('\n')



/** Read a process command name via ps; returns '' when unavailable. */
export function readProcessCommand(pid) {
  try {
    return execFileSync('/bin/ps', ['-p', String(pid), '-o', 'comm='], {
      encoding: 'utf8',
      timeout: 2000,
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim()
  } catch {
    return ''
  }
}

/**
 * Resolve the macOS DSH desktop targets. Exported for tests; production calls
 * with no options. Only reports available when this host really is a child of
 * the DeepSeek Harness Electron main process (not `dsh web` from a terminal,
 * not a Node test runner).
 */
export function macRestartTargets(options = {}) {
  const platform = options.platform !== undefined ? options.platform : process.platform
  if (platform !== 'darwin') return { available: false, reason: '当前不是 macOS 桌面端', platform }
  const exists = typeof options.existsSync === 'function' ? options.existsSync : existsSync
  const execPath = options.execPath !== undefined ? String(options.execPath) : String(process.execPath || process.argv[0] || '')
  const hostPid = options.hostPid !== undefined ? Number(options.hostPid) : process.pid
  const mainPid = options.ppid !== undefined ? Number(options.ppid) : process.ppid
  if (!Number.isInteger(mainPid) || mainPid <= 1 || mainPid === hostPid) {
    return { available: false, reason: '没有找到 DSH 主进程（请从桌面端启动）', platform }
  }
  const marker = '.app/Contents/MacOS/'
  const markerAt = execPath.indexOf(marker)
  // The desktop host runs from the Electron app binary
  // (<...>.app/Contents/MacOS/DeepSeek Harness). A `dsh web` / CLI session runs
  // from node and must not be treated as the desktop app.
  if (markerAt < 0) return { available: false, reason: '当前不是 DSH 桌面端（无法自动重启）', platform }
  const appPath = execPath.slice(0, markerAt + 4)
  if (!exists(appPath)) return { available: false, reason: '没有找到 DSH 应用（' + appPath + '）', platform }
  const parentCommand = options.parentCommand !== undefined
    ? String(options.parentCommand)
    : readProcessCommand(mainPid)
  const parentIsApp = parentCommand !== '' && (
    parentCommand === execPath || parentCommand.startsWith(appPath + '/')
  )
  if (!parentIsApp) {
    return { available: false, reason: '当前不是 DSH 桌面端主进程（无法自动重启）', platform, appPath, mainPid, hostPid }
  }
  if (!exists('/usr/bin/open') || !exists('/bin/sh')) {
    return { available: false, reason: '缺少系统命令 /usr/bin/open 或 /bin/sh', platform }
  }
  return { available: true, reason: '', platform, appPath, mainPid, hostPid, execPath }
}

/** macOS restart helper: build the script, run it dry, or launch it detached. */
export async function restartDshProcessMac(dryRun = false, target = macRestartTargets(), options = {}) {
  if (!target || target.available !== true) throw new Error((target && target.reason) || '当前环境不能自动重启 DSH')
  const root = options.rootDir || join(macDshHome(), 'dsh-model-deck')
  await mkdir(root, { recursive: true })
  const scriptPath = join(root, 'restart-dsh-macos.sh')
  const logPath = join(root, 'restart.log')
  await writeFile(scriptPath, MAC_RESTART_SCRIPT, 'utf8')
  try { await chmod(scriptPath, 0o755) } catch {}
  if (dryRun) {
    const output = await new Promise((resolveRun, rejectRun) => {
      execFile('/bin/sh', [scriptPath, '--dry-run', String(target.mainPid), String(target.hostPid), target.appPath, logPath, String(target.execPath || '')], {
        timeout: 5000,
        encoding: 'utf8',
      }, (error, stdout, stderr) => {
        if (error) { error.stderr = stderr; rejectRun(error); return }
        resolveRun(stdout)
      })
    })
    return `dry-run: main=${target.mainPid} host=${target.hostPid} app=${target.appPath} log=${logPath} (${String(output || '').trim()})`
  }
  const helperEnv = { ...process.env }
  for (const key of Object.keys(helperEnv)) {
    if (key === 'ELECTRON_RUN_AS_NODE' || key === 'NODE_CHANNEL_FD' || key === 'NODE_CHANNEL_SERIALIZATION_MODE'
      || key === 'NODE_OPTIONS' || key === 'NODE_EXTRA_CA_CERTS' || key.startsWith('DSH_')) {
      delete helperEnv[key]
    }
  }
  const child = spawn('/bin/sh', [scriptPath, String(target.mainPid), String(target.hostPid), target.appPath, logPath, String(target.execPath || '')], {
    detached: true,
    stdio: 'ignore',
    cwd: '/',
    env: helperEnv,
  })
  await new Promise((resolveSpawn, rejectSpawn) => {
    let settled = false
    const timer = setTimeout(() => {
      if (settled) return
      settled = true
      resolveSpawn()
    }, 1000)
    child.once('error', (error) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      rejectSpawn(error)
    })
    child.once('spawn', () => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      resolveSpawn()
    })
  })
  child.unref()
  return `macOS restart helper started: main=${target.mainPid} host=${target.hostPid} app=${target.appPath} log=${logPath}`
}
