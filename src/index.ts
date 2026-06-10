#!/usr/bin/env node
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { registerManageTools } from './tools/manage.js';
import { registerJiraTools } from './tools/jira.js';
import { registerConfluenceTools } from './tools/confluence.js';

const server = new McpServer({
  name: 'atlassian-multi',
  version: '1.0.0',
});

registerManageTools(server);
registerJiraTools(server);
registerConfluenceTools(server);

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch(err => {
  process.stderr.write(`Fatal: ${err.message}\n`);
  process.exit(1);
});
