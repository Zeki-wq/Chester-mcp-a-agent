import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { registerChesterTools } from './tools.mjs'

export async function startChesterMcpServer() {
  const server = new McpServer({
    name: 'chester-mcp-agent',
    version: '1.0.0',
  })

  registerChesterTools(server)

  const transport = new StdioServerTransport()
  await server.connect(transport)
  return server
}
