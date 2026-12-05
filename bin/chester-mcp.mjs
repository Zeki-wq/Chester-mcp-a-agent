#!/usr/bin/env node
import { startChesterMcpServer } from '../src/server.mjs'

startChesterMcpServer().catch((err) => {
  console.error('[chester-mcp-agent] Fatal error:', err)
  process.exit(1)
})
