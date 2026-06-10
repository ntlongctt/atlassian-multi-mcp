import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { loadAccounts, saveAccounts, normalizeSite, getConfigPath } from '../accounts.js';
import { createClient } from '../client.js';

export function registerManageTools(server: McpServer): void {

  server.tool(
    'list_atlassian_accounts',
    'List all configured Atlassian accounts',
    {},
    async () => {
      const accounts = loadAccounts();
      if (accounts.length === 0) {
        return {
          content: [{
            type: 'text' as const,
            text: `No accounts configured. Config file: ${getConfigPath()}\nUse add_atlassian_account to add one.`,
          }],
        };
      }
      const list = accounts.map(a =>
        `• ${a.alias} — ${a.site} (${a.email})` +
        (a.isDefault ? ' [default]' : '') +
        (a.projectPrefixes?.length ? `\n  Project prefixes: ${a.projectPrefixes.join(', ')}` : '')
      ).join('\n');
      return { content: [{ type: 'text' as const, text: list }] };
    }
  );

  server.tool(
    'add_atlassian_account',
    'Add a new Atlassian account (Jira/Confluence workspace)',
    {
      alias: z.string().describe('Short name, e.g. "radekwork" or "work"'),
      site: z.string().describe('Atlassian site hostname, e.g. "radekwork.atlassian.net" or just "radekwork"'),
      email: z.string().email().describe('Atlassian account email'),
      token: z.string().describe('Atlassian API token (from id.atlassian.com/manage-profile/security/api-tokens)'),
      projectPrefixes: z.string().optional().describe('Comma-separated Jira project keys to auto-route, e.g. "RES,RS,SHIELD"'),
      isDefault: z.boolean().optional().describe('Set as default account when no hint is provided'),
    },
    async ({ alias, site, email, token, projectPrefixes, isDefault }) => {
      const accounts = loadAccounts();
      const normalizedSite = normalizeSite(site);

      const existing = accounts.findIndex(a => a.alias === alias || normalizeSite(a.site) === normalizedSite);
      const prefixes = projectPrefixes
        ? projectPrefixes.split(',').map(p => p.trim().toUpperCase()).filter(Boolean)
        : [];

      const account = { alias, site: normalizedSite, email, token, projectPrefixes: prefixes, isDefault: isDefault ?? accounts.length === 0 };

      if (existing >= 0) {
        accounts[existing] = account;
      } else {
        if (isDefault) accounts.forEach(a => { a.isDefault = false; });
        accounts.push(account);
      }

      saveAccounts(accounts);

      // Test connection
      try {
        const client = createClient(account);
        const res = await client.get('/rest/api/3/myself');
        return {
          content: [{
            type: 'text' as const,
            text: `Account "${alias}" saved and verified.\nConnected as: ${(res.data as Record<string, string>).displayName} (${(res.data as Record<string, string>).emailAddress})`,
          }],
        };
      } catch (err) {
        return {
          content: [{
            type: 'text' as const,
            text: `Account "${alias}" saved but connection test failed: ${(err as Error).message}\nCheck your email and API token.`,
          }],
        };
      }
    }
  );

  server.tool(
    'remove_atlassian_account',
    'Remove a configured Atlassian account',
    {
      alias: z.string().describe('Alias of the account to remove'),
    },
    async ({ alias }) => {
      const accounts = loadAccounts();
      const idx = accounts.findIndex(a => a.alias === alias);
      if (idx < 0) {
        return { content: [{ type: 'text' as const, text: `Account "${alias}" not found.` }] };
      }
      accounts.splice(idx, 1);
      saveAccounts(accounts);
      return { content: [{ type: 'text' as const, text: `Account "${alias}" removed.` }] };
    }
  );

  server.tool(
    'set_default_atlassian_account',
    'Set the default Atlassian account used when no site hint is given',
    {
      alias: z.string().describe('Alias of the account to set as default'),
    },
    async ({ alias }) => {
      const accounts = loadAccounts();
      const account = accounts.find(a => a.alias === alias);
      if (!account) {
        return { content: [{ type: 'text' as const, text: `Account "${alias}" not found.` }] };
      }
      accounts.forEach(a => { a.isDefault = a.alias === alias; });
      saveAccounts(accounts);
      return { content: [{ type: 'text' as const, text: `"${alias}" is now the default account.` }] };
    }
  );

  server.tool(
    'test_atlassian_connection',
    'Test connection and credentials for a configured Atlassian account',
    {
      alias: z.string().optional().describe('Account alias to test (omit to test all)'),
    },
    async ({ alias }) => {
      const accounts = loadAccounts();
      const targets = alias ? accounts.filter(a => a.alias === alias) : accounts;

      if (targets.length === 0) {
        return { content: [{ type: 'text' as const, text: alias ? `Account "${alias}" not found.` : 'No accounts configured.' }] };
      }

      const results = await Promise.allSettled(
        targets.map(async a => {
          const client = createClient(a);
          const res = await client.get('/rest/api/3/myself');
          const data = res.data as Record<string, string>;
          return `✓ ${a.alias} (${a.site}): ${data.displayName} <${data.emailAddress}>`;
        })
      );

      const lines = results.map((r, i) =>
        r.status === 'fulfilled' ? r.value : `✗ ${targets[i].alias}: ${(r.reason as Error).message}`
      );

      return { content: [{ type: 'text' as const, text: lines.join('\n') }] };
    }
  );
}
