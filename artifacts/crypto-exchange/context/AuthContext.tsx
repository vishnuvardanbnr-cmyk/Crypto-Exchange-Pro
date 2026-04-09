import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";

export type AuthMethod = "email" | "google" | "apple" | "phone";

export interface LinkedAccount {
  method: AuthMethod;
  identifier: string;
  linkedAt: number;
}

export interface User {
  id: string;
  displayName: string;
  email: string;
  phone?: string;
  avatar?: string;
  primaryMethod: AuthMethod;
  linkedAccounts: LinkedAccount[];
  createdAt: number;
  lastLogin: number;
  notificationsEnabled: boolean;
  priceAlertsEnabled: boolean;
  twoFactorEnabled: boolean;
  currency: string;
  language: string;
  isAdmin?: boolean;
}

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  isLoggedIn: boolean;
  register: (method: AuthMethod, data: RegisterData) => Promise<void>;
  login: (method: AuthMethod, data: LoginData) => Promise<void>;
  logout: () => Promise<void>;
  updateUser: (updates: Partial<User>) => Promise<void>;
  linkAccount: (method: AuthMethod, identifier: string) => Promise<void>;
  unlinkAccount: (method: AuthMethod) => Promise<void>;
  checkEmailExists: (email: string) => Promise<boolean>;
}

export interface RegisterData {
  displayName?: string;
  email?: string;
  password?: string;
  phone?: string;
  googleToken?: string;
  appleToken?: string;
  otp?: string;
}

export interface LoginData {
  email?: string;
  password?: string;
  phone?: string;
  googleToken?: string;
  appleToken?: string;
  otp?: string;
}

const STORAGE_KEY = "cryptox_user_v1";
const USERS_DB_KEY = "cryptox_users_db_v1";
const API_BASE = process.env.EXPO_PUBLIC_API_BASE
  ? process.env.EXPO_PUBLIC_API_BASE
  : `https://${process.env["EXPO_PUBLIC_DOMAIN"] ?? "localhost:8080"}`;

async function fetchIsAdmin(userId: string): Promise<boolean> {
  try {
    const res = await fetch(`${API_BASE}/api/auth/check-admin`, {
      headers: { "x-user-id": userId },
    });
    if (!res.ok) return false;
    const data = await res.json();
    return !!data.isAdmin;
  } catch {
    return false;
  }
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  loading: true,
  isLoggedIn: false,
  register: async () => {},
  login: async () => {},
  logout: async () => {},
  updateUser: async () => {},
  linkAccount: async () => {},
  unlinkAccount: async () => {},
  checkEmailExists: async () => false,
});

function generateId(): string {
  return `u_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

async function getUsersDb(): Promise<Record<string, any>> {
  try {
    const raw = await AsyncStorage.getItem(USERS_DB_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch { return {}; }
}

async function saveUsersDb(db: Record<string, any>): Promise<void> {
  await AsyncStorage.setItem(USERS_DB_KEY, JSON.stringify(db));
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(STORAGE_KEY);
        if (raw) {
          const stored: User = JSON.parse(raw);
          setUser(stored);
          const isAdmin = await fetchIsAdmin(stored.id);
          if (isAdmin !== !!stored.isAdmin) {
            const updated = { ...stored, isAdmin };
            setUser(updated);
            await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
          }
        }
      } catch {}
      setLoading(false);
    })();
  }, []);

  const saveUser = useCallback(async (u: User | null) => {
    setUser(u);
    if (u) await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(u));
    else await AsyncStorage.removeItem(STORAGE_KEY);
  }, []);

  const checkEmailExists = useCallback(async (email: string): Promise<boolean> => {
    const db = await getUsersDb();
    return Object.values(db).some((u: any) => u.email?.toLowerCase() === email.toLowerCase());
  }, []);

  const register = useCallback(async (method: AuthMethod, data: RegisterData) => {
    const db = await getUsersDb();

    if (method === "email") {
      if (!data.email || !data.password) throw new Error("Email and password required");
      const exists = Object.values(db).some((u: any) => u.email?.toLowerCase() === data.email!.toLowerCase());
      if (exists) throw new Error("Email already registered. Please sign in.");
      if (data.password.length < 6) throw new Error("Password must be at least 6 characters");
    }

    const newUser: User = {
      id: generateId(),
      displayName: data.displayName || (data.email ? data.email.split("@")[0] : "CryptoX User"),
      email: data.email ?? "",
      phone: data.phone,
      primaryMethod: method,
      linkedAccounts: [{ method, identifier: data.email ?? data.phone ?? method, linkedAt: Date.now() }],
      createdAt: Date.now(),
      lastLogin: Date.now(),
      notificationsEnabled: true,
      priceAlertsEnabled: true,
      twoFactorEnabled: false,
      currency: "USD",
      language: "en",
    };

    db[newUser.id] = { ...newUser, passwordHash: data.password ?? "" };
    await saveUsersDb(db);
    const isAdmin = await fetchIsAdmin(newUser.id);
    await saveUser({ ...newUser, isAdmin });
  }, [saveUser]);

  const login = useCallback(async (method: AuthMethod, data: LoginData) => {
    const db = await getUsersDb();

    if (method === "email") {
      if (!data.email || !data.password) throw new Error("Email and password required");
      const entry = Object.values(db).find((u: any) =>
        u.email?.toLowerCase() === data.email!.toLowerCase() && u.passwordHash === data.password
      ) as any;
      if (!entry) throw new Error("Invalid email or password");
      const u: User = { ...entry, lastLogin: Date.now() };
      delete (u as any).passwordHash;
      db[u.id] = { ...db[u.id], lastLogin: Date.now() };
      await saveUsersDb(db);
      const isAdmin = await fetchIsAdmin(u.id);
      await saveUser({ ...u, isAdmin });
      return;
    }

    if (method === "google" || method === "apple") {
      const identifier = data.googleToken ?? data.appleToken ?? "";
      const existing = Object.values(db).find((u: any) =>
        u.linkedAccounts?.some((a: any) => a.method === method && a.identifier === identifier)
      ) as any;
      if (existing) {
        const u: User = { ...existing, lastLogin: Date.now() };
        delete (u as any).passwordHash;
        db[u.id] = { ...db[u.id], lastLogin: Date.now() };
        await saveUsersDb(db);
        const isAdmin = await fetchIsAdmin(u.id);
        await saveUser({ ...u, isAdmin });
        return;
      }
      throw new Error("No account linked to this " + method + " account. Please register first.");
    }

    if (method === "phone") {
      if (!data.phone) throw new Error("Phone number required");
      const existing = Object.values(db).find((u: any) =>
        u.linkedAccounts?.some((a: any) => a.method === "phone" && a.identifier === data.phone)
      ) as any;
      if (existing) {
        const u: User = { ...existing, lastLogin: Date.now() };
        delete (u as any).passwordHash;
        const isAdmin = await fetchIsAdmin(u.id);
        await saveUser({ ...u, isAdmin });
        return;
      }
      throw new Error("No account found for this phone number.");
    }

    throw new Error("Invalid auth method");
  }, [saveUser]);

  const logout = useCallback(async () => {
    await saveUser(null);
  }, [saveUser]);

  const updateUser = useCallback(async (updates: Partial<User>) => {
    if (!user) return;
    const updated = { ...user, ...updates };
    const db = await getUsersDb();
    db[user.id] = { ...db[user.id], ...updates };
    await saveUsersDb(db);
    await saveUser(updated);
  }, [user, saveUser]);

  const linkAccount = useCallback(async (method: AuthMethod, identifier: string) => {
    if (!user) throw new Error("Not logged in");
    const alreadyLinked = user.linkedAccounts.some((a) => a.method === method);
    if (alreadyLinked) throw new Error(`${method} is already linked`);
    const updated: User = {
      ...user,
      linkedAccounts: [...user.linkedAccounts, { method, identifier, linkedAt: Date.now() }],
    };
    const db = await getUsersDb();
    db[user.id] = { ...db[user.id], linkedAccounts: updated.linkedAccounts };
    await saveUsersDb(db);
    await saveUser(updated);
  }, [user, saveUser]);

  const unlinkAccount = useCallback(async (method: AuthMethod) => {
    if (!user) throw new Error("Not logged in");
    if (user.linkedAccounts.length <= 1) throw new Error("Cannot unlink the only login method");
    if (user.primaryMethod === method) throw new Error("Cannot unlink your primary login method");
    const updated: User = {
      ...user,
      linkedAccounts: user.linkedAccounts.filter((a) => a.method !== method),
    };
    const db = await getUsersDb();
    db[user.id] = { ...db[user.id], linkedAccounts: updated.linkedAccounts };
    await saveUsersDb(db);
    await saveUser(updated);
  }, [user, saveUser]);

  return (
    <AuthContext.Provider value={{ user, loading, isLoggedIn: !!user, register, login, logout, updateUser, linkAccount, unlinkAccount, checkEmailExists }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
