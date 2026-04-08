import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";

export type NotifType = "trade" | "price" | "staking" | "system" | "security" | "promo";

export interface AppNotification {
  id: string;
  type: NotifType;
  title: string;
  body: string;
  timestamp: number;
  read: boolean;
  icon?: string;
  data?: Record<string, any>;
}

interface NotificationsContextValue {
  notifications: AppNotification[];
  unreadCount: number;
  addNotification: (n: Omit<AppNotification, "id" | "timestamp" | "read">) => void;
  markRead: (id: string) => void;
  markAllRead: () => void;
  deleteNotification: (id: string) => void;
  clearAll: () => void;
}

const STORAGE_KEY = "cryptox_notifications_v1";

const NotificationsContext = createContext<NotificationsContextValue>({
  notifications: [],
  unreadCount: 0,
  addNotification: () => {},
  markRead: () => {},
  markAllRead: () => {},
  deleteNotification: () => {},
  clearAll: () => {},
});

const SEED_NOTIFS: AppNotification[] = [
  { id: "n_seed1", type: "system", title: "Welcome to CryptoX!", body: "Your account is set up and ready. Start trading with live market data.", timestamp: Date.now() - 3600000, read: false, icon: "star" },
  { id: "n_seed2", type: "price", title: "BTC all-time high approaching", body: "Bitcoin is up +4.1% today and nearing key resistance at $75,000.", timestamp: Date.now() - 7200000, read: false, icon: "trending-up" },
  { id: "n_seed3", type: "staking", title: "Staking rewards accruing", body: "Your ETH staking position is earning 4.2% APY. Rewards update daily.", timestamp: Date.now() - 86400000, read: true, icon: "percent" },
  { id: "n_seed4", type: "promo", title: "New earn products available", body: "INJ High Yield Staking at 22.5% APY is now live. Subscribe today.", timestamp: Date.now() - 172800000, read: true, icon: "gift" },
];

function genId(): string {
  return `n_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
}

export function NotificationsProvider({ children }: { children: React.ReactNode }) {
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const loaded = useRef(false);

  useEffect(() => {
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed: AppNotification[] = JSON.parse(raw);
          setNotifications(parsed.length > 0 ? parsed : SEED_NOTIFS);
        } else {
          setNotifications(SEED_NOTIFS);
        }
      } catch {
        setNotifications(SEED_NOTIFS);
      }
      loaded.current = true;
    })();
  }, []);

  const persist = useCallback((notifs: AppNotification[]) => {
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(notifs)).catch(() => {});
  }, []);

  const addNotification = useCallback((n: Omit<AppNotification, "id" | "timestamp" | "read">) => {
    setNotifications((prev) => {
      const next = [{ ...n, id: genId(), timestamp: Date.now(), read: false }, ...prev].slice(0, 100);
      persist(next);
      return next;
    });
  }, [persist]);

  const markRead = useCallback((id: string) => {
    setNotifications((prev) => {
      const next = prev.map((n) => n.id === id ? { ...n, read: true } : n);
      persist(next);
      return next;
    });
  }, [persist]);

  const markAllRead = useCallback(() => {
    setNotifications((prev) => {
      const next = prev.map((n) => ({ ...n, read: true }));
      persist(next);
      return next;
    });
  }, [persist]);

  const deleteNotification = useCallback((id: string) => {
    setNotifications((prev) => {
      const next = prev.filter((n) => n.id !== id);
      persist(next);
      return next;
    });
  }, [persist]);

  const clearAll = useCallback(() => {
    setNotifications([]);
    persist([]);
  }, [persist]);

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <NotificationsContext.Provider value={{ notifications, unreadCount, addNotification, markRead, markAllRead, deleteNotification, clearAll }}>
      {children}
    </NotificationsContext.Provider>
  );
}

export function useNotifications() {
  return useContext(NotificationsContext);
}
