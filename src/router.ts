import { Account, loadAccounts, normalizeSite } from './accounts.js';

export function resolveAccount(hint?: string, accounts?: Account[]): Account {
  const all = accounts ?? loadAccounts();

  if (all.length === 0) {
    throw new Error(
      'No Atlassian accounts configured. Use the add_atlassian_account tool first.'
    );
  }

  if (!hint || hint.trim() === '') {
    if (all.length === 1) return all[0];
    const def = all.find(a => a.isDefault);
    if (def) return def;
    const names = all.map(a => `"${a.alias}" (${a.site})`).join(', ');
    throw new Error(
      `Multiple accounts configured: ${names}. Provide a site hint, alias, or issue URL.`
    );
  }

  const h = hint.trim();

  // Full URL: https://site.atlassian.net/browse/KEY-123
  if (h.includes('://') || h.startsWith('http')) {
    try {
      const hostname = new URL(h.startsWith('http') ? h : `https://${h}`).hostname;
      const match = all.find(a => normalizeSite(a.site) === hostname || hostname === a.site);
      if (match) return match;
    } catch {}
  }

  // Partial hostname: radekwork or radekwork.atlassian.net
  if (h.includes('.atlassian.net') || !h.includes('-')) {
    const normalized = normalizeSite(h);
    const match = all.find(a => normalizeSite(a.site) === normalized || a.alias?.toLowerCase() === h.toLowerCase());
    if (match) return match;
  }

  // Issue key: PROJECT-123 → look up projectPrefixes
  const keyMatch = h.match(/^([A-Z][A-Z0-9_]*)-\d+$/i);
  if (keyMatch) {
    const prefix = keyMatch[1].toUpperCase();
    const match = all.find(a => a.projectPrefixes?.map(p => p.toUpperCase()).includes(prefix));
    if (match) return match;
    // key given but no prefix mapping → fall through to single-account shortcut
  }

  // Alias match (case-insensitive)
  const aliasMatch = all.find(a => a.alias?.toLowerCase() === h.toLowerCase());
  if (aliasMatch) return aliasMatch;

  // Partial site match
  const partialMatch = all.find(a =>
    a.site.toLowerCase().includes(h.toLowerCase()) ||
    h.toLowerCase().includes(a.site.toLowerCase().split('.')[0])
  );
  if (partialMatch) return partialMatch;

  // Single account → use regardless (best-effort)
  if (all.length === 1) return all[0];

  throw new Error(
    `Cannot resolve account for "${h}". ` +
    `Available: ${all.map(a => `"${a.alias}" (${a.site})`).join(', ')}`
  );
}

/** Extract bare issue key from a key or full URL. */
export function extractIssueKey(input: string): string {
  const urlMatch = input.match(/browse\/([A-Z][A-Z0-9_]*-\d+)/i);
  if (urlMatch) return urlMatch[1].toUpperCase();
  const keyMatch = input.match(/([A-Z][A-Z0-9_]*-\d+)/i);
  if (keyMatch) return keyMatch[1].toUpperCase();
  return input;
}
