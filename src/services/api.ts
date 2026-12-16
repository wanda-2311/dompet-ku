import {
  BootstrapData,
  TransaksiFilter,
  TransaksiPaginatedResult
} from '../types/finance';

const STORAGE_URL_KEY = 'dompetku_gas_api_url';
const STORAGE_KEY_KEY = 'dompetku_gas_api_key';

export function getApiConfig(): { url: string; apiKey: string; source: 'env' | 'local' | 'none' } {
  const envUrl = (import.meta.env.VITE_GAS_API_URL || '').trim();
  const envKey = (import.meta.env.VITE_GAS_API_KEY || '').trim();

  if (envUrl && !envUrl.includes('GANTI_DENGAN_DEPLOYMENT_ID')) {
    return { url: envUrl, apiKey: envKey, source: 'env' };
  }

  if (typeof window !== 'undefined') {
    const localUrl = (window.localStorage.getItem(STORAGE_URL_KEY) || '').trim();
    const localKey = (window.localStorage.getItem(STORAGE_KEY_KEY) || '').trim();
    if (localUrl) {
      return { url: localUrl, apiKey: localKey, source: 'local' };
    }
  }

  return { url: '', apiKey: '', source: 'none' };
}

export function saveLocalApiConfig(url: string, apiKey: string): void {
  if (typeof window === 'undefined') return;
  const cleanUrl = url.trim();
  const cleanKey = apiKey.trim();
  if (cleanUrl) {
    window.localStorage.setItem(STORAGE_URL_KEY, cleanUrl);
  } else {
    window.localStorage.removeItem(STORAGE_URL_KEY);
  }
  if (cleanKey) {
    window.localStorage.setItem(STORAGE_KEY_KEY, cleanKey);
  } else {
    window.localStorage.removeItem(STORAGE_KEY_KEY);
  }
}

interface ApiEnvelope<T> {
  ok: boolean;
  data?: T;
  error?: string;
}

async function requestGas<T>(
  action: string,
  payload: Record<string, unknown> = {},
  method: 'GET' | 'POST' = 'POST'
): Promise<T> {
  const cfg = getApiConfig();
  if (!cfg.url) {
    throw new Error('BACKEND_NOT_CONFIGURED');
  }

  let response: Response;

  if (method === 'GET') {
    const query = new URLSearchParams();
    query.set('action', action);
    if (cfg.apiKey) query.set('apiKey', cfg.apiKey);
    Object.entries(payload).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        query.set(key, String(value));
      }
    });
    const sep = cfg.url.includes('?') ? '&' : '?';
    response = await fetch(cfg.url + sep + query.toString(), {
      method: 'GET',
      redirect: 'follow'
    });
  } else {
    const body = JSON.stringify({
      ...payload,
      action,
      apiKey: cfg.apiKey || undefined
    });
    // text/plain menghindari CORS preflight block pada redirect Web App Google Apps Script
    response = await fetch(cfg.url, {
      method: 'POST',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8'
      },
      body,
      redirect: 'follow'
    });
  }

  if (!response.ok) {
    throw new Error('Gagal menghubungi server Google Apps Script (HTTP ' + response.status + ').');
  }

  const json = (await response.json()) as ApiEnvelope<T>;
  if (!json.ok) {
    throw new Error(json.error || 'Terjadi kesalahan pada server.');
  }
  return json.data as T;
}

export const gasApi = {
  ping: () => requestGas<{ app: string; time: string }>('ping', {}, 'GET'),

  getBootstrap: (month: string) =>
    requestGas<BootstrapData>('getBootstrap', { month }, 'GET'),

  getTransaksi: (filter: TransaksiFilter, limit = 20, offset = 0) =>
    requestGas<TransaksiPaginatedResult>(
      'getTransaksi',
      {
        month: filter.month,
        jenis: filter.jenis,
        kategori: filter.kategori,
        dompetId: filter.dompetId,
        profil: filter.profil,
        search: filter.search,
        limit,
        offset
      },
      'GET'
    ),

  exportTransaksi: (filter: TransaksiFilter) =>
    requestGas<TransaksiPaginatedResult>(
      'exportTransaksi',
      {
        month: filter.month,
        jenis: filter.jenis,
        kategori: filter.kategori,
        dompetId: filter.dompetId,
        profil: filter.profil,
        search: filter.search
      },
      'GET'
    ),

  createTransaksi: (payload: Record<string, unknown>) =>
    requestGas('createTransaksi', payload, 'POST'),
  updateTransaksi: (payload: Record<string, unknown>) =>
    requestGas('updateTransaksi', payload, 'POST'),
  deleteTransaksi: (id: string) =>
    requestGas('deleteTransaksi', { id }, 'POST'),
  createTransfer: (payload: Record<string, unknown>) =>
    requestGas('createTransfer', payload, 'POST'),

  createDompet: (payload: Record<string, unknown>) =>
    requestGas('createDompet', payload, 'POST'),
  updateDompet: (payload: Record<string, unknown>) =>
    requestGas('updateDompet', payload, 'POST'),
  deleteDompet: (id: string) =>
    requestGas('deleteDompet', { id }, 'POST'),

  createProfil: (payload: Record<string, unknown>) =>
    requestGas('createProfil', payload, 'POST'),
  updateProfil: (payload: Record<string, unknown>) =>
    requestGas('updateProfil', payload, 'POST'),
  deleteProfil: (id: string) =>
    requestGas('deleteProfil', { id }, 'POST'),

  createKategori: (payload: Record<string, unknown>) =>
    requestGas('createKategori', payload, 'POST'),
  updateKategori: (payload: Record<string, unknown>) =>
    requestGas('updateKategori', payload, 'POST'),
  deleteKategori: (id: string) =>
    requestGas('deleteKategori', { id }, 'POST'),

  createTabungan: (payload: Record<string, unknown>) =>
    requestGas('createTabungan', payload, 'POST'),
  updateTabungan: (payload: Record<string, unknown>) =>
    requestGas('updateTabungan', payload, 'POST'),
  deleteTabungan: (id: string) =>
    requestGas('deleteTabungan', { id }, 'POST'),
  setorTabungan: (payload: Record<string, unknown>) =>
    requestGas('setorTabungan', payload, 'POST'),

  createCicilan: (payload: Record<string, unknown>) =>
    requestGas('createCicilan', payload, 'POST'),
  updateCicilan: (payload: Record<string, unknown>) =>
    requestGas('updateCicilan', payload, 'POST'),
  deleteCicilan: (id: string) =>
    requestGas('deleteCicilan', { id }, 'POST'),
  bayarCicilan: (payload: Record<string, unknown>) =>
    requestGas('bayarCicilan', payload, 'POST')
};
