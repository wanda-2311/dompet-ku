import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  BootstrapData,
  CalculatorPrefill,
  Profil,
  ToastItem,
  TransaksiFilter,
  TransaksiPaginatedResult
} from '../types/finance';
import { gasApi, getApiConfig } from '../services/api';
import { getCurrentMonthYm } from '../utils/format';

const ACTIVE_PROFILE_KEY = 'dompetku_active_profile_id';

export interface ConfirmOptions {
  title: string;
  message: string;
  note?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'danger' | 'warning';
}

interface FinanceContextValue {
  bootstrap: BootstrapData | null;
  selectedMonth: string;
  setSelectedMonth: (month: string) => void;
  loading: boolean;
  syncing: boolean;
  error: string | null;
  isConfigured: boolean;
  activeProfile: Profil | null;
  setActiveProfileId: (id: string) => void;
  refreshAll: (forceMonth?: string) => Promise<void>;
  invalidateAndRefresh: () => Promise<void>;
  getTransaksiCached: (
    filter: TransaksiFilter,
    options?: { force?: boolean; appendOffset?: number; limit?: number }
  ) => Promise<TransaksiPaginatedResult>;
  getCachedTransaksiSync: (filter: TransaksiFilter) => TransaksiPaginatedResult | null;
  calculatorPrefill: CalculatorPrefill | null;
  setCalculatorPrefill: (prefill: CalculatorPrefill | null) => void;
  consumeCalculatorPrefill: (target: 'transaksi' | 'tabungan' | 'cicilan') => number | null;
  toasts: ToastItem[];
  showToast: (message: string, type?: 'success' | 'error' | 'info') => void;
  dismissToast: (id: number) => void;
  openConfigModal: () => void;
  configModalOpen: boolean;
  closeConfigModal: () => void;
  confirmState: ConfirmOptions | null;
  confirmAction: (options: ConfirmOptions) => Promise<boolean>;
  resolveConfirm: (confirmed: boolean) => void;
}

const FinanceContext = createContext<FinanceContextValue | undefined>(undefined);

function serializeFilterKey(filter: TransaksiFilter): string {
  return JSON.stringify([
    filter.month,
    filter.jenis,
    filter.kategori,
    filter.dompetId,
    filter.profil,
    filter.search.trim().toLowerCase()
  ]);
}

export const FinanceProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [selectedMonth, setSelectedMonthState] = useState<string>(getCurrentMonthYm());
  const [bootstrap, setBootstrap] = useState<BootstrapData | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [syncing, setSyncing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [isConfigured, setIsConfigured] = useState<boolean>(() => getApiConfig().source !== 'none');
  const [activeProfileId, setActiveProfileIdState] = useState<string>(() => {
    if (typeof window === 'undefined') return '';
    return window.localStorage.getItem(ACTIVE_PROFILE_KEY) || '';
  });
  const [calculatorPrefill, setCalculatorPrefill] = useState<CalculatorPrefill | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [configModalOpen, setConfigModalOpen] = useState<boolean>(false);
  const [confirmState, setConfirmState] = useState<ConfirmOptions | null>(null);
  const confirmResolverRef = useRef<((value: boolean) => void) | null>(null);

  // Client-side in-memory caches (0ms perpindahan antar menu)
  const bootstrapCacheRef = useRef<Map<string, BootstrapData>>(new Map());
  const transaksiCacheRef = useRef<Map<string, TransaksiPaginatedResult>>(new Map());
  const toastIdRef = useRef<number>(1);

  const showToast = useCallback((message: string, type: 'success' | 'error' | 'info' = 'success') => {
    const id = toastIdRef.current++;
    setToasts((prev) => [...prev, { id, type, message }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 3600);
  }, []);

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const confirmAction = useCallback((options: ConfirmOptions): Promise<boolean> => {
    if (confirmResolverRef.current) {
      confirmResolverRef.current(false);
    }
    setConfirmState(options);
    return new Promise<boolean>((resolve) => {
      confirmResolverRef.current = resolve;
    });
  }, []);

  const resolveConfirm = useCallback((confirmed: boolean) => {
    const resolver = confirmResolverRef.current;
    confirmResolverRef.current = null;
    setConfirmState(null);
    if (resolver) resolver(confirmed);
  }, []);

  const loadBootstrap = useCallback(async (month: string, force = false) => {
    const cfg = getApiConfig();
    if (cfg.source === 'none') {
      setIsConfigured(false);
      setLoading(false);
      setSyncing(false);
      setError(null);
      return;
    }

    setIsConfigured(true);

    if (!force && bootstrapCacheRef.current.has(month)) {
      setBootstrap(bootstrapCacheRef.current.get(month) || null);
      setLoading(false);
      setError(null);
      return;
    }

    if (bootstrapCacheRef.current.size === 0) {
      setLoading(true);
    } else {
      setSyncing(true);
    }
    setError(null);

    try {
      const data = await gasApi.getBootstrap(month);
      bootstrapCacheRef.current.set(month, data);
      setBootstrap(data);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal memuat data dari Google Sheets.';
      if (msg === 'BACKEND_NOT_CONFIGURED') {
        setIsConfigured(false);
      } else {
        setError(msg);
      }
    } finally {
      setLoading(false);
      setSyncing(false);
    }
  }, []);

  useEffect(() => {
    loadBootstrap(selectedMonth, false);
  }, [selectedMonth, loadBootstrap]);

  const setSelectedMonth = useCallback((month: string) => {
    setSelectedMonthState(month);
  }, []);

  const refreshAll = useCallback(
    async (forceMonth?: string) => {
      const targetMonth = forceMonth || selectedMonth;
      bootstrapCacheRef.current.clear();
      transaksiCacheRef.current.clear();
      await loadBootstrap(targetMonth, true);
    },
    [selectedMonth, loadBootstrap]
  );

  const invalidateAndRefresh = useCallback(async () => {
    bootstrapCacheRef.current.clear();
    transaksiCacheRef.current.clear();
    await loadBootstrap(selectedMonth, true);
  }, [selectedMonth, loadBootstrap]);

  const getCachedTransaksiSync = useCallback((filter: TransaksiFilter) => {
    const key = serializeFilterKey(filter);
    return transaksiCacheRef.current.get(key) || null;
  }, []);

  const getTransaksiCached = useCallback(
    async (
      filter: TransaksiFilter,
      options?: { force?: boolean; appendOffset?: number; limit?: number }
    ): Promise<TransaksiPaginatedResult> => {
      const key = serializeFilterKey(filter);
      const limit = options?.limit ?? 20;
      const appendOffset = options?.appendOffset ?? 0;

      if (!options?.force && appendOffset === 0 && transaksiCacheRef.current.has(key)) {
        return transaksiCacheRef.current.get(key)!;
      }

      const fresh = await gasApi.getTransaksi(filter, limit, appendOffset);
      if (appendOffset > 0 && transaksiCacheRef.current.has(key)) {
        const prev = transaksiCacheRef.current.get(key)!;
        const merged: TransaksiPaginatedResult = {
          ...fresh,
          items: [...prev.items, ...fresh.items]
        };
        transaksiCacheRef.current.set(key, merged);
        return merged;
      }

      transaksiCacheRef.current.set(key, fresh);
      return fresh;
    },
    []
  );

  const setActiveProfileId = useCallback((id: string) => {
    setActiveProfileIdState(id);
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(ACTIVE_PROFILE_KEY, id);
    }
  }, []);

  const activeProfile = useMemo<Profil | null>(() => {
    if (!bootstrap || bootstrap.profil.length === 0) return null;
    const found = bootstrap.profil.find((p) => p.id === activeProfileId);
    return found || bootstrap.profil[0];
  }, [bootstrap, activeProfileId]);

  const consumeCalculatorPrefill = useCallback(
    (target: 'transaksi' | 'tabungan' | 'cicilan'): number | null => {
      if (!calculatorPrefill || calculatorPrefill.target !== target) return null;
      const val = calculatorPrefill.nominal;
      setCalculatorPrefill(null);
      return val;
    },
    [calculatorPrefill]
  );

  const value: FinanceContextValue = {
    bootstrap,
    selectedMonth,
    setSelectedMonth,
    loading,
    syncing,
    error,
    isConfigured,
    activeProfile,
    setActiveProfileId,
    refreshAll,
    invalidateAndRefresh,
    getTransaksiCached,
    getCachedTransaksiSync,
    calculatorPrefill,
    setCalculatorPrefill,
    consumeCalculatorPrefill,
    toasts,
    showToast,
    dismissToast,
    openConfigModal: () => setConfigModalOpen(true),
    configModalOpen,
    closeConfigModal: () => setConfigModalOpen(false),
    confirmState,
    confirmAction,
    resolveConfirm
  };

  return <FinanceContext.Provider value={value}>{children}</FinanceContext.Provider>;
};

export function useFinance(): FinanceContextValue {
  const ctx = useContext(FinanceContext);
  if (!ctx) throw new Error('useFinance harus dipakai di dalam FinanceProvider');
  return ctx;
}
