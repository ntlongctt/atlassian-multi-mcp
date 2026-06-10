import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { resolveAccount, extractIssueKey } from '../router.js';
import { createClient } from '../client.js';
import { loadAccounts } from '../accounts.js';

const siteHint = z.string().optional().describe(
  'Site hint: alias, hostname, issue key (e.g. "RES-1"), or full URL. Auto-detected if omitted.'
);

export function registerJiraTools(server: McpServer): void {

  server.tool(
    'getJiraIssue',
    'Get a Jira issue by key or URL',
    {
      issueKey: z.string().describe('Issue key (e.g. RES-123) or full Jira URL'),
    },
    async ({ issueKey }) => {
      const account = resolveAccount(issueKey);
      const client = createClient(account);
      const key = extractIssueKey(issueKey);
      const res = await client.get(`/rest/api/3/issue/${key}`);
      return { content: [{ type: 'text' as const, text: JSON.stringify(res.data, null, 2) }] };
    }
  );

  server.tool(
    'searchJiraIssuesUsingJql',
    'Search Jira issues using JQL query',
    {
      jql: z.string().describe('JQL query string'),
      maxResults: z.number().optional().default(50).describe('Max results (default 50)'),
      startAt: z.number().optional().default(0).describe('Pagination offset'),
      fields: z.string().optional().describe('Comma-separated fields to return'),
      site: siteHint,
    },
    async ({ jql, maxResults, startAt, fields, site }) => {
      const account = resolveAccount(site);
      const client = createClient(account);
      const res = await client.post('/rest/api/3/issue/search', {
        jql,
        maxResults: maxResults ?? 50,
        startAt: startAt ?? 0,
        fields: fields ? fields.split(',').map(f => f.trim()) : undefined,
      });
      return { content: [{ type: 'text' as const, text: JSON.stringify(res.data, null, 2) }] };
    }
  );

  server.tool(
    'createJiraIssue',
    'Create a new Jira issue',
    {
      site: z.string().describe('Site alias, hostname, or project key to identify the account'),
      projectKey: z.string().describe('Jira project key, e.g. "RES"'),
      summary: z.string().describe('Issue summary/title'),
      issueType: z.string().describe('Issue type name, e.g. "Story", "Bug", "Task"'),
      description: z.string().optional().describe('Issue description (plain text)'),
      assignee: z.string().optional().describe('Assignee account ID'),
      priority: z.string().optional().describe('Priority name, e.g. "High", "Medium"'),
      labels: z.array(z.string()).optional().describe('Labels to apply'),
      parentKey: z.string().optional().describe('Parent issue key (for sub-tasks/child issues)'),
      customFields: z.record(z.unknown()).optional().describe('Additional custom fields as key-value pairs'),
    },
    async ({ site, projectKey, summary, issueType, description, assignee, priority, labels, parentKey, customFields }) => {
      const account = resolveAccount(site ?? projectKey);
      const client = createClient(account);

      const fields: Record<string, unknown> = {
        project: { key: projectKey },
        summary,
        issuetype: { name: issueType },
      };

      if (description) {
        fields.description = {
          type: 'doc', version: 1,
          content: [{ type: 'paragraph', content: [{ type: 'text', text: description }] }],
        };
      }
      if (assignee) fields.assignee = { accountId: assignee };
      if (priority) fields.priority = { name: priority };
      if (labels?.length) fields.labels = labels;
      if (parentKey) fields.parent = { key: parentKey };
      if (customFields) Object.assign(fields, customFields);

      const res = await client.post('/rest/api/3/issue', { fields });
      return { content: [{ type: 'text' as const, text: JSON.stringify(res.data, null, 2) }] };
    }
  );

  server.tool(
    'editJiraIssue',
    'Update fields on an existing Jira issue',
    {
      issueKey: z.string().describe('Issue key (e.g. RES-123) or full URL'),
      summary: z.string().optional(),
      description: z.string().optional().describe('New description (plain text)'),
      assignee: z.string().optional().describe('Assignee account ID'),
      priority: z.string().optional().describe('Priority name'),
      labels: z.array(z.string()).optional(),
      customFields: z.record(z.unknown()).optional().describe('Custom fields as key-value pairs'),
    },
    async ({ issueKey, summary, description, assignee, priority, labels, customFields }) => {
      const account = resolveAccount(issueKey);
      const client = createClient(account);
      const key = extractIssueKey(issueKey);

      const fields: Record<string, unknown> = {};
      if (summary) fields.summary = summary;
      if (description) {
        fields.description = {
          type: 'doc', version: 1,
          content: [{ type: 'paragraph', content: [{ type: 'text', text: description }] }],
        };
      }
      if (assignee !== undefined) fields.assignee = assignee ? { accountId: assignee } : null;
      if (priority) fields.priority = { name: priority };
      if (labels) fields.labels = labels;
      if (customFields) Object.assign(fields, customFields);

      await client.put(`/rest/api/3/issue/${key}`, { fields });
      return { content: [{ type: 'text' as const, text: `Issue ${key} updated successfully.` }] };
    }
  );

  server.tool(
    'addCommentToJiraIssue',
    'Add a comment to a Jira issue',
    {
      issueKey: z.string().describe('Issue key (e.g. RES-123) or full URL'),
      comment: z.string().describe('Comment text'),
    },
    async ({ issueKey, comment }) => {
      const account = resolveAccount(issueKey);
      const client = createClient(account);
      const key = extractIssueKey(issueKey);
      const res = await client.post(`/rest/api/3/issue/${key}/comment`, {
        body: {
          type: 'doc', version: 1,
          content: [{ type: 'paragraph', content: [{ type: 'text', text: comment }] }],
        },
      });
      return { content: [{ type: 'text' as const, text: JSON.stringify(res.data, null, 2) }] };
    }
  );

  server.tool(
    'getTransitionsForJiraIssue',
    'Get available workflow transitions for a Jira issue',
    {
      issueKey: z.string().describe('Issue key (e.g. RES-123) or full URL'),
    },
    async ({ issueKey }) => {
      const account = resolveAccount(issueKey);
      const client = createClient(account);
      const key = extractIssueKey(issueKey);
      const res = await client.get(`/rest/api/3/issue/${key}/transitions`);
      return { content: [{ type: 'text' as const, text: JSON.stringify(res.data, null, 2) }] };
    }
  );

  server.tool(
    'transitionJiraIssue',
    'Transition a Jira issue to a new workflow status',
    {
      issueKey: z.string().describe('Issue key (e.g. RES-123) or full URL'),
      transitionId: z.string().describe('Transition ID (from getTransitionsForJiraIssue)'),
      comment: z.string().optional().describe('Optional comment to add with the transition'),
    },
    async ({ issueKey, transitionId, comment }) => {
      const account = resolveAccount(issueKey);
      const client = createClient(account);
      const key = extractIssueKey(issueKey);

      const body: Record<string, unknown> = { transition: { id: transitionId } };
      if (comment) {
        body.update = {
          comment: [{ add: { body: { type: 'doc', version: 1, content: [{ type: 'paragraph', content: [{ type: 'text', text: comment }] }] } } }],
        };
      }

      await client.post(`/rest/api/3/issue/${key}/transitions`, body);
      return { content: [{ type: 'text' as const, text: `Issue ${key} transitioned successfully.` }] };
    }
  );

  server.tool(
    'getVisibleJiraProjects',
    'List Jira projects accessible to the account',
    {
      site: siteHint,
      query: z.string().optional().describe('Filter projects by name'),
      maxResults: z.number().optional().default(50),
    },
    async ({ site, query, maxResults }) => {
      const account = resolveAccount(site);
      const client = createClient(account);
      const params: Record<string, unknown> = { maxResults: maxResults ?? 50 };
      if (query) params.query = query;
      const res = await client.get('/rest/api/3/project/search', { params });
      return { content: [{ type: 'text' as const, text: JSON.stringify(res.data, null, 2) }] };
    }
  );

  server.tool(
    'getJiraProjectIssueTypesMetadata',
    'Get issue types and metadata for a Jira project',
    {
      projectKey: z.string().describe('Jira project key'),
      site: siteHint,
    },
    async ({ projectKey, site }) => {
      const account = resolveAccount(site ?? projectKey);
      const client = createClient(account);
      const res = await client.get(`/rest/api/3/issue/createmeta/${projectKey}/issuetypes`);
      return { content: [{ type: 'text' as const, text: JSON.stringify(res.data, null, 2) }] };
    }
  );

  server.tool(
    'getJiraIssueTypeMetaWithFields',
    'Get fields available for a specific issue type in a project',
    {
      projectKey: z.string().describe('Jira project key'),
      issueTypeId: z.string().describe('Issue type ID'),
      site: siteHint,
    },
    async ({ projectKey, issueTypeId, site }) => {
      const account = resolveAccount(site ?? projectKey);
      const client = createClient(account);
      const res = await client.get(`/rest/api/3/issue/createmeta/${projectKey}/issuetypes/${issueTypeId}`);
      return { content: [{ type: 'text' as const, text: JSON.stringify(res.data, null, 2) }] };
    }
  );

  server.tool(
    'lookupJiraAccountId',
    'Search for Jira user accounts by name or email',
    {
      query: z.string().describe('Name or email to search for'),
      site: siteHint,
    },
    async ({ query, site }) => {
      const account = resolveAccount(site);
      const client = createClient(account);
      const res = await client.get('/rest/api/3/user/search', { params: { query, maxResults: 10 } });
      return { content: [{ type: 'text' as const, text: JSON.stringify(res.data, null, 2) }] };
    }
  );

  server.tool(
    'getIssueLinkTypes',
    'Get available issue link types (e.g. "blocks", "relates to")',
    {
      site: siteHint,
    },
    async ({ site }) => {
      const account = resolveAccount(site);
      const client = createClient(account);
      const res = await client.get('/rest/api/3/issueLinkType');
      return { content: [{ type: 'text' as const, text: JSON.stringify(res.data, null, 2) }] };
    }
  );

  server.tool(
    'createIssueLink',
    'Create a link between two Jira issues',
    {
      linkType: z.string().describe('Link type name, e.g. "blocks", "relates to"'),
      inwardIssueKey: z.string().describe('Inward issue key'),
      outwardIssueKey: z.string().describe('Outward issue key'),
      comment: z.string().optional(),
    },
    async ({ linkType, inwardIssueKey, outwardIssueKey, comment }) => {
      const account = resolveAccount(inwardIssueKey);
      const client = createClient(account);
      const body: Record<string, unknown> = {
        type: { name: linkType },
        inwardIssue: { key: extractIssueKey(inwardIssueKey) },
        outwardIssue: { key: extractIssueKey(outwardIssueKey) },
      };
      if (comment) {
        body.comment = { body: { type: 'doc', version: 1, content: [{ type: 'paragraph', content: [{ type: 'text', text: comment }] }] } };
      }
      await client.post('/rest/api/3/issueLink', body);
      return { content: [{ type: 'text' as const, text: `Link created: ${inwardIssueKey} ${linkType} ${outwardIssueKey}` }] };
    }
  );

  server.tool(
    'addWorklogToJiraIssue',
    'Log time spent on a Jira issue',
    {
      issueKey: z.string().describe('Issue key (e.g. RES-123) or full URL'),
      timeSpent: z.string().describe('Time spent, e.g. "2h 30m", "1d"'),
      comment: z.string().optional().describe('Work description'),
      started: z.string().optional().describe('ISO 8601 datetime when work started (default: now)'),
    },
    async ({ issueKey, timeSpent, comment, started }) => {
      const account = resolveAccount(issueKey);
      const client = createClient(account);
      const key = extractIssueKey(issueKey);
      const body: Record<string, unknown> = { timeSpent };
      if (started) body.started = started;
      if (comment) {
        body.comment = { type: 'doc', version: 1, content: [{ type: 'paragraph', content: [{ type: 'text', text: comment }] }] };
      }
      const res = await client.post(`/rest/api/3/issue/${key}/worklog`, body);
      return { content: [{ type: 'text' as const, text: JSON.stringify(res.data, null, 2) }] };
    }
  );

  server.tool(
    'getJiraIssueRemoteIssueLinks',
    'Get remote issue links (external links) on a Jira issue',
    {
      issueKey: z.string().describe('Issue key (e.g. RES-123) or full URL'),
    },
    async ({ issueKey }) => {
      const account = resolveAccount(issueKey);
      const client = createClient(account);
      const key = extractIssueKey(issueKey);
      const res = await client.get(`/rest/api/3/issue/${key}/remotelink`);
      return { content: [{ type: 'text' as const, text: JSON.stringify(res.data, null, 2) }] };
    }
  );

  server.tool(
    'atlassianUserInfo',
    'Get current user info for a configured account',
    {
      site: siteHint,
    },
    async ({ site }) => {
      const account = resolveAccount(site);
      const client = createClient(account);
      const res = await client.get('/rest/api/3/myself');
      return { content: [{ type: 'text' as const, text: JSON.stringify(res.data, null, 2) }] };
    }
  );

  server.tool(
    'getAccessibleAtlassianResources',
    'List all configured Atlassian accounts/sites',
    {},
    async () => {
      const accounts = loadAccounts();
      const resources = accounts.map(a => ({
        id: a.alias,
        url: `https://${a.site}`,
        name: a.alias,
        site: a.site,
        isDefault: a.isDefault ?? false,
        projectPrefixes: a.projectPrefixes ?? [],
      }));
      return { content: [{ type: 'text' as const, text: JSON.stringify(resources, null, 2) }] };
    }
  );
}
