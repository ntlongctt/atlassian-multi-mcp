import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { resolveAccount } from '../router.js';
import { createClient } from '../client.js';

const siteHint = z.string().optional().describe(
  'Site hint: alias, hostname, or full URL. Auto-detected if omitted.'
);

export function registerConfluenceTools(server: McpServer): void {

  server.tool(
    'getConfluencePage',
    'Get a Confluence page by ID',
    {
      pageId: z.string().describe('Confluence page ID'),
      site: siteHint,
    },
    async ({ pageId, site }) => {
      const account = resolveAccount(site);
      const client = createClient(account);
      const res = await client.get(`/wiki/rest/api/content/${pageId}`, {
        params: { expand: 'body.storage,version,ancestors,space' },
      });
      return { content: [{ type: 'text' as const, text: JSON.stringify(res.data, null, 2) }] };
    }
  );

  server.tool(
    'createConfluencePage',
    'Create a new Confluence page',
    {
      site: z.string().describe('Site alias or hostname'),
      spaceKey: z.string().describe('Confluence space key'),
      title: z.string().describe('Page title'),
      content: z.string().describe('Page content in storage format (HTML) or plain text'),
      parentId: z.string().optional().describe('Parent page ID'),
      isStorageFormat: z.boolean().optional().default(false).describe('True if content is already in storage format HTML; false for plain text'),
    },
    async ({ site, spaceKey, title, content, parentId, isStorageFormat }) => {
      const account = resolveAccount(site);
      const client = createClient(account);

      const body: Record<string, unknown> = {
        type: 'page',
        title,
        space: { key: spaceKey },
        body: {
          storage: {
            value: isStorageFormat ? content : `<p>${content.replace(/\n/g, '</p><p>')}</p>`,
            representation: 'storage',
          },
        },
      };

      if (parentId) body.ancestors = [{ id: parentId }];

      const res = await client.post('/wiki/rest/api/content', body);
      return { content: [{ type: 'text' as const, text: JSON.stringify(res.data, null, 2) }] };
    }
  );

  server.tool(
    'updateConfluencePage',
    'Update an existing Confluence page',
    {
      pageId: z.string().describe('Confluence page ID'),
      title: z.string().describe('New page title'),
      content: z.string().describe('New page content'),
      versionNumber: z.number().describe('Current version number (increment by 1)'),
      site: siteHint,
      isStorageFormat: z.boolean().optional().default(false),
    },
    async ({ pageId, title, content, versionNumber, site, isStorageFormat }) => {
      const account = resolveAccount(site);
      const client = createClient(account);

      const res = await client.put(`/wiki/rest/api/content/${pageId}`, {
        version: { number: versionNumber },
        title,
        type: 'page',
        body: {
          storage: {
            value: isStorageFormat ? content : `<p>${content.replace(/\n/g, '</p><p>')}</p>`,
            representation: 'storage',
          },
        },
      });
      return { content: [{ type: 'text' as const, text: JSON.stringify(res.data, null, 2) }] };
    }
  );

  server.tool(
    'searchConfluenceUsingCql',
    'Search Confluence using CQL (Confluence Query Language)',
    {
      cql: z.string().describe('CQL query, e.g. "space = DEV AND type = page AND text ~ \\"authentication\\""'),
      limit: z.number().optional().default(25),
      start: z.number().optional().default(0),
      site: siteHint,
    },
    async ({ cql, limit, start, site }) => {
      const account = resolveAccount(site);
      const client = createClient(account);
      const res = await client.get('/wiki/rest/api/content/search', {
        params: { cql, limit: limit ?? 25, start: start ?? 0, expand: 'version,space' },
      });
      return { content: [{ type: 'text' as const, text: JSON.stringify(res.data, null, 2) }] };
    }
  );

  server.tool(
    'getConfluenceSpaces',
    'List Confluence spaces',
    {
      site: siteHint,
      type: z.enum(['global', 'personal']).optional().describe('Filter by space type'),
      limit: z.number().optional().default(25),
    },
    async ({ site, type, limit }) => {
      const account = resolveAccount(site);
      const client = createClient(account);
      const params: Record<string, unknown> = { limit: limit ?? 25, expand: 'description.plain' };
      if (type) params.type = type;
      const res = await client.get('/wiki/rest/api/space', { params });
      return { content: [{ type: 'text' as const, text: JSON.stringify(res.data, null, 2) }] };
    }
  );

  server.tool(
    'getPagesInConfluenceSpace',
    'Get pages in a Confluence space',
    {
      spaceKey: z.string().describe('Confluence space key'),
      site: siteHint,
      limit: z.number().optional().default(25),
      start: z.number().optional().default(0),
    },
    async ({ spaceKey, site, limit, start }) => {
      const account = resolveAccount(site);
      const client = createClient(account);
      const res = await client.get(`/wiki/rest/api/space/${spaceKey}/content`, {
        params: { limit: limit ?? 25, start: start ?? 0, expand: 'version' },
      });
      return { content: [{ type: 'text' as const, text: JSON.stringify(res.data, null, 2) }] };
    }
  );

  server.tool(
    'getConfluencePageDescendants',
    'Get child pages of a Confluence page',
    {
      pageId: z.string().describe('Parent page ID'),
      site: siteHint,
      limit: z.number().optional().default(25),
    },
    async ({ pageId, site, limit }) => {
      const account = resolveAccount(site);
      const client = createClient(account);
      const res = await client.get(`/wiki/rest/api/content/${pageId}/child/page`, {
        params: { limit: limit ?? 25, expand: 'version' },
      });
      return { content: [{ type: 'text' as const, text: JSON.stringify(res.data, null, 2) }] };
    }
  );

  server.tool(
    'getConfluencePageFooterComments',
    'Get footer comments on a Confluence page',
    {
      pageId: z.string().describe('Page ID'),
      site: siteHint,
    },
    async ({ pageId, site }) => {
      const account = resolveAccount(site);
      const client = createClient(account);
      const res = await client.get(`/wiki/rest/api/content/${pageId}/child/comment`, {
        params: { expand: 'body.view,version', depth: 'all' },
      });
      return { content: [{ type: 'text' as const, text: JSON.stringify(res.data, null, 2) }] };
    }
  );

  server.tool(
    'createConfluenceFooterComment',
    'Add a footer comment to a Confluence page',
    {
      pageId: z.string().describe('Page ID'),
      comment: z.string().describe('Comment text'),
      site: siteHint,
    },
    async ({ pageId, comment, site }) => {
      const account = resolveAccount(site);
      const client = createClient(account);
      const res = await client.post('/wiki/rest/api/content', {
        type: 'comment',
        container: { id: pageId, type: 'page' },
        body: {
          storage: {
            value: `<p>${comment}</p>`,
            representation: 'storage',
          },
        },
      });
      return { content: [{ type: 'text' as const, text: JSON.stringify(res.data, null, 2) }] };
    }
  );

  server.tool(
    'getConfluencePageInlineComments',
    'Get inline comments on a Confluence page',
    {
      pageId: z.string().describe('Page ID'),
      site: siteHint,
    },
    async ({ pageId, site }) => {
      const account = resolveAccount(site);
      const client = createClient(account);
      const res = await client.get(`/wiki/rest/api/content/${pageId}/child/comment`, {
        params: { expand: 'body.view,version,extensions.inlineProperties', depth: 'all' },
      });
      return { content: [{ type: 'text' as const, text: JSON.stringify(res.data, null, 2) }] };
    }
  );

  server.tool(
    'getConfluenceCommentChildren',
    'Get replies to a Confluence comment',
    {
      commentId: z.string().describe('Parent comment ID'),
      site: siteHint,
    },
    async ({ commentId, site }) => {
      const account = resolveAccount(site);
      const client = createClient(account);
      const res = await client.get(`/wiki/rest/api/content/${commentId}/child/comment`, {
        params: { expand: 'body.view,version' },
      });
      return { content: [{ type: 'text' as const, text: JSON.stringify(res.data, null, 2) }] };
    }
  );

  server.tool(
    'createConfluenceInlineComment',
    'Add an inline comment to a Confluence page',
    {
      pageId: z.string().describe('Page ID'),
      comment: z.string().describe('Comment text'),
      site: siteHint,
    },
    async ({ pageId, comment, site }) => {
      const account = resolveAccount(site);
      const client = createClient(account);
      const res = await client.post('/wiki/rest/api/content', {
        type: 'comment',
        container: { id: pageId, type: 'page' },
        extensions: { location: 'inline' },
        body: {
          storage: { value: `<p>${comment}</p>`, representation: 'storage' },
        },
      });
      return { content: [{ type: 'text' as const, text: JSON.stringify(res.data, null, 2) }] };
    }
  );
}
