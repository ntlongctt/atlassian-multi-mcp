import axios, { AxiosInstance, AxiosError } from 'axios';
import { Account } from './accounts.js';

export function createClient(account: Account): AxiosInstance {
  const auth = Buffer.from(`${account.email}:${account.token}`).toString('base64');
  const client = axios.create({
    baseURL: `https://${account.site}`,
    headers: {
      Authorization: `Basic ${auth}`,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    timeout: 30_000,
  });

  client.interceptors.response.use(
    r => r,
    (err: AxiosError) => {
      const status = err.response?.status;
      const data = err.response?.data as Record<string, unknown> | undefined;
      const msg = data?.message ?? data?.errorMessages ?? err.message;
      throw new Error(`Atlassian API error ${status}: ${JSON.stringify(msg)}`);
    }
  );

  return client;
}
