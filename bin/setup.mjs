#!/usr/bin/env node
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const entryScript = path.resolve(__dirname, 'chester-mcp.mjs')
const REPO_SPEC = 'github:Zeki-wq/Chester-mcp-a-agent'

const args = process.argv.slice(2)
const useLocal = args.includes('--local')
const writeIdx = args.indexOf('--write')
const writeTarget = writeIdx >= 0 ? (args[writeIdx + 1] || 'all') : null

const cmd = useLocal ? 'node' : process.platform === 'win32' ? 'cmd' : 'npx'
const cmdArgs = useLocal
  ? [entryScript]
  : process.platform === 'win32'
    ? ['/c', 'npx', '-y', REPO_SPEC]
    : ['-y', REPO_SPEC]

function paths() {
  const home = os.homedir()
  const appData = process.env.APPDATA || path.join(home, 'AppData', 'Roaming')
  return {
    claudeDesktop:
      process.platform === 'win32'
        ? path.join(appData, 'Claude', 'claude_desktop_config.json')
        : process.platform === 'darwin'
          ? path.join(home, 'Library', 'Application Support', 'Claude', 'claude_desktop_config.json')
          : path.join(process.env.XDG_CONFIG_HOME || path.join(home, '.config'), 'Claude', 'claude_desktop_config.json'),
    codexToml: path.join(process.env.CODEX_HOME || path.join(home, '.codex'), 'config.toml'),
    antigravity: path.join(home, '.gemini', 'antigravity', 'mcp_config.json'),
    opencode: path.join(process.env.XDG_CONFIG_HOME || path.join(home, '.config'), 'opencode', 'opencode.json'),
  }
}

function mergeJsonFile(filePath, mutator) {
  let obj = {}
  if (fs.existsSync(filePath)) {
    const raw = fs.readFileSync(filePath, 'utf8').trim()
    if (raw) {
      fs.copyFileSync(filePath, `${filePath}.bak`)
      obj = JSON.parse(raw)
    }
  }
  mutator(obj)
  fs.mkdirSync(path.dirname(filePath), { recursive: true })
  fs.writeFileSync(filePath, JSON.stringify(obj, null, 2) + '\n', 'utf8')
  console.log(`Updated ${filePath}`)
}

function upsertCodexToml(filePath) {
  let content = ''
  if (fs.existsSync(filePath)) {
    content = fs.readFileSync(filePath, 'utf8')
    fs.copyFileSync(filePath, `${filePath}.bak`)
  }
  const block = [
    '[mcp_servers.chester]',
    `command = ${JSON.stringify(cmd)}`,
    `args = ${JSON.stringify(cmdArgs)}`,
    ...(!useLocal ? ['startup_timeout_sec = 45'] : []),
    '',
  ].join('\n')

  if (/^\[mcp_servers\.chester\]/m.test(content)) {
    content = content.replace(/^\[mcp_servers\.chester\][\s\S]*?(?=^\[|(?![\s\S]))/m, block)
  } else {
    content = (content ? content.trimEnd() + '\n\n' : '') + block
  }
  fs.mkdirSync(path.dirname(filePath), { recursive: true })
  fs.writeFileSync(filePath, content, 'utf8')
  console.log(`Updated ${filePath}`)
}

const p = paths()

if (writeTarget) {
  const all = writeTarget === 'all'
  if (all || writeTarget === 'claude' || writeTarget === 'claude-desktop') {
    mergeJsonFile(p.claudeDesktop, (obj) => {
      obj.mcpServers = obj.mcpServers || {}
      obj.mcpServers.chester = { command: cmd, args: cmdArgs }
    })
  }
  if (all || writeTarget === 'antigravity') {
    mergeJsonFile(p.antigravity, (obj) => {
      obj.mcpServers = obj.mcpServers || {}
      obj.mcpServers.chester = { command: cmd, args: cmdArgs }
    })
  }
  if (all || writeTarget === 'opencode') {
    mergeJsonFile(p.opencode, (obj) => {
      if (!obj.$schema) obj.$schema = 'https://opencode.ai/config.json'
      obj.mcp = obj.mcp || {}
      obj.mcp.chester = { type: 'local', command: [cmd, ...cmdArgs], enabled: true }
    })
  }
  if (all || writeTarget === 'codex') {
    upsertCodexToml(p.codexToml)
  }
  console.log('\nDone! Restart your AI client(s) and make sure Chester AI Bridge is enabled.')
} else {
  const cliArgsStr = useLocal
    ? `node "${entryScript}"`
    : process.platform === 'win32'
      ? `cmd /c npx -y ${REPO_SPEC}`
      : `npx -y ${REPO_SPEC}`
  console.log('=== Chester MCP Agent Configurations ===')
  console.log(`Mode: ${useLocal ? `local (${entryScript})` : `github (${REPO_SPEC})`}\n`)

  console.log(`1) Claude Desktop (${p.claudeDesktop})`)
  console.log(JSON.stringify({ mcpServers: { chester: { command: cmd, args: cmdArgs } } }, null, 2))

  console.log('\n2) Claude Code (CLI)')
  console.log(`claude mcp add --transport stdio chester -- ${cliArgsStr}`)

  console.log(`\n3) Codex CLI (${p.codexToml} veya CLI)`)
  console.log(`codex mcp add chester -- ${cliArgsStr}`)
  console.log(
    `[mcp_servers.chester]\ncommand = ${JSON.stringify(cmd)}\nargs = ${JSON.stringify(cmdArgs)}${!useLocal ? '\nstartup_timeout_sec = 45' : ''}`,
  )

  console.log(`\n4) Antigravity (${p.antigravity})`)
  console.log(JSON.stringify({ mcpServers: { chester: { command: cmd, args: cmdArgs } } }, null, 2))

  console.log(`\n5) OpenCode (${p.opencode})`)
  console.log(
    JSON.stringify(
      { $schema: 'https://opencode.ai/config.json', mcp: { chester: { type: 'local', command: [cmd, ...cmdArgs], enabled: true } } },
      null,
      2,
    ),
  )

  console.log('\nOtomatik yazmak için:')
  console.log('  node bin/setup.mjs --write all         (veya claude-desktop | codex | antigravity | opencode)')
  console.log('  node bin/setup.mjs --local --write all (klonlanmış yerel yol ile)')
}
