import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';

export interface Account {
  alias: string;
  site: string; // e.g. "radekwork.atlassian.net"
  email: string;
  token: string;
  projectPrefixes?: string[];
  isDefault?: boolean;
}

export interface AccountsConfig {
  accounts: Account[];
}

const CONFIG_PATH = process.env.ATLASSIAN_ACCOUNTS_FILE
  ?? path.join(os.homedir(), '.atlassian-accounts.json');

export function getConfigPath(): string {
  return CONFIG_PATH;
}

export function loadAccounts(): Account[] {
  if (!fs.existsSync(CONFIG_PATH)) return [];
  try {
    const raw = fs.readFileSync(CONFIG_PATH, 'utf-8');
    const config: AccountsConfig = JSON.parse(raw);
    return config.accounts ?? [];
  } catch {
    return [];
  }
}

export function saveAccounts(accounts: Account[]): void {
  fs.writeFileSync(CONFIG_PATH, JSON.stringify({ accounts }, null, 2), 'utf-8');
}

export function normalizeSite(site: string): string {
  site = site.trim().toLowerCase();
  if (!site.includes('.')) site = `${site}.atlassian.net`;
  site = site.replace(/^https?:\/\//, '');
  site = site.replace(/\/$/, '');
  return site;
}
