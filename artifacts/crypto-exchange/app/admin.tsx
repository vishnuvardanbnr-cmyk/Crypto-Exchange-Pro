import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useRouter } from "expo-router";
import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "@/context/ThemeContext";

const API_BASE = process.env.EXPO_PUBLIC_API_BASE ?? "http://localhost:8080";
const ADMIN_KEY = "cryptox-admin-2024";

function adminFetch(path: string, opts?: RequestInit) {
  return fetch(`${API_BASE}${path}`, {
    ...opts,
    headers: {
      "Content-Type": "application/json",
      "X-Admin-Key": ADMIN_KEY,
      ...(opts?.headers ?? {}),
    },
  });
}

const COIN_OPTIONS = [
  "BTC","ETH","BNB","SOL","XRP","ADA","DOGE","AVAX","TRX","DOT",
  "MATIC","LINK","LTC","ATOM","UNI","NEAR","ARB","OP","APT","SUI",
  "INJ","USDT","USDC",
];

type DepositRow = { id: number; user_id: string; coin: string; network: string; amount: string; status: string; created_at: string };
type WithdrawalRow = { id: number; user_id: string; coin: string; amount: string; address: string; status: string; created_at: string };
type AddressRow = { id: number; coin: string; network: string; address: string; memo?: string; label?: string };
type UserAddressRow = { id: number; user_id: string; coin: string; network: string; address: string; memo?: string; created_at: string };

type Panel = "menu" | "credit" | "tradableCoins" | "userAddresses" | "addresses" | "deposits" | "withdrawals";

export default function AdminScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const topPad = Platform.OS === "web" ? 20 : insets.top + 8;

  const [panel, setPanel] = useState<Panel>("menu");

  const [authed, setAuthed] = useState(false);
  const [adminInput, setAdminInput] = useState("");
  const [authError, setAuthError] = useState("");

  const verifyAdmin = () => {
    if (adminInput.trim() === ADMIN_KEY) {
      setAuthed(true);
      setAuthError("");
    } else {
      setAuthError("Invalid admin key.");
    }
  };

  const Header = ({ title, onBack }: { title: string; onBack: () => void }) => (
    <View style={[styles.header, { paddingTop: topPad, backgroundColor: colors.card, borderBottomColor: colors.border }]}>
      <TouchableOpacity onPress={onBack} style={styles.backBtn}>
        <Feather name="arrow-left" size={20} color={colors.foreground} />
      </TouchableOpacity>
      <Text style={[styles.headerTitle, { color: colors.foreground }]}>{title}</Text>
      <View style={{ width: 40 }} />
    </View>
  );

  if (!authed) {
    return (
      <View style={[styles.screen, { backgroundColor: colors.background }]}>
        <Header title="Admin Panel" onBack={() => router.back()} />
        <View style={{ flex: 1, justifyContent: "center", padding: 24, gap: 16 }}>
          <View style={{ alignItems: "center", gap: 10, marginBottom: 8 }}>
            <View style={[styles.iconCircle, { backgroundColor: "#F0B90B18" }]}>
              <Feather name="shield" size={32} color="#F0B90B" />
            </View>
            <Text style={{ fontSize: 20, fontFamily: "Inter_700Bold", color: colors.foreground }}>Admin Access</Text>
            <Text style={{ fontSize: 13, fontFamily: "Inter_400Regular", color: colors.mutedForeground, textAlign: "center" }}>
              Enter the admin key to access the control panel.
            </Text>
          </View>
          <TextInput
            style={[styles.input, { backgroundColor: colors.card, borderColor: authError ? "#F6465D" : colors.border, color: colors.foreground }]}
            placeholder="Admin key"
            placeholderTextColor={colors.mutedForeground}
            value={adminInput}
            onChangeText={(t) => { setAdminInput(t); setAuthError(""); }}
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
            onSubmitEditing={verifyAdmin}
          />
          {authError ? <Text style={{ color: "#F6465D", fontSize: 12, fontFamily: "Inter_400Regular" }}>{authError}</Text> : null}
          <TouchableOpacity style={[styles.btn, { backgroundColor: "#F0B90B" }]} onPress={verifyAdmin} activeOpacity={0.85}>
            <Text style={{ fontSize: 15, fontFamily: "Inter_700Bold", color: "#000" }}>Unlock</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  if (panel === "credit") return <CreditPanel colors={colors} insets={insets} onBack={() => setPanel("menu")} topPad={topPad} />;
  if (panel === "tradableCoins") return <TradableCoinsPanel colors={colors} insets={insets} onBack={() => setPanel("menu")} topPad={topPad} />;
  if (panel === "userAddresses") return <UserAddressesPanel colors={colors} insets={insets} onBack={() => setPanel("menu")} topPad={topPad} />;
  if (panel === "addresses") return <AddressesPanel colors={colors} insets={insets} onBack={() => setPanel("menu")} topPad={topPad} />;
  if (panel === "deposits") return <DepositsPanel colors={colors} insets={insets} onBack={() => setPanel("menu")} topPad={topPad} />;
  if (panel === "withdrawals") return <WithdrawalsPanel colors={colors} insets={insets} onBack={() => setPanel("menu")} topPad={topPad} />;

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: topPad, backgroundColor: colors.card, borderBottomColor: colors.border }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Feather name="arrow-left" size={20} color={colors.foreground} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.foreground }]}>Admin Panel</Text>
        <TouchableOpacity onPress={() => { setAuthed(false); setAdminInput(""); }} style={styles.backBtn}>
          <Feather name="lock" size={18} color={colors.mutedForeground} />
        </TouchableOpacity>
      </View>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 10 }}>
        <Text style={[styles.sectionLabel, { color: colors.mutedForeground }]}>WALLET MANAGEMENT</Text>
        <MenuCard icon="plus-circle" iconColor="#0ECB81" title="Credit User Balance" desc="Add funds to a user's account after deposit confirmation" onPress={() => setPanel("credit")} colors={colors} />
        <MenuCard icon="toggle-right" iconColor="#F0B90B" title="Tradable Coins" desc="Enable or disable coins for deposit and wallet display" onPress={() => setPanel("tradableCoins")} colors={colors} />
        <MenuCard icon="users" iconColor="#628EEA" title="User Deposit Addresses" desc="View each user's unique deposit address per coin" onPress={() => setPanel("userAddresses")} colors={colors} />
        <MenuCard icon="map-pin" iconColor="#F0B90B" title="Admin Hot Wallet" desc="Configure admin sweep-to wallet addresses" onPress={() => setPanel("addresses")} colors={colors} />
        <Text style={[styles.sectionLabel, { color: colors.mutedForeground, marginTop: 8 }]}>REQUESTS</Text>
        <MenuCard icon="arrow-down-circle" iconColor="#628EEA" title="Deposit Requests" desc="View user deposit submissions" onPress={() => setPanel("deposits")} colors={colors} />
        <MenuCard icon="arrow-up-circle" iconColor="#9945FF" title="Withdrawal Requests" desc="View and process withdrawal requests" onPress={() => setPanel("withdrawals")} colors={colors} />
      </ScrollView>
    </View>
  );
}

function MenuCard({ icon, iconColor, title, desc, onPress, colors }: any) {
  return (
    <TouchableOpacity style={[styles.menuCard, { backgroundColor: colors.card, borderColor: colors.border }]} onPress={onPress} activeOpacity={0.85}>
      <View style={[styles.menuIcon, { backgroundColor: iconColor + "18" }]}>
        <Feather name={icon} size={22} color={iconColor} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: 15, fontFamily: "Inter_600SemiBold", color: colors.foreground }}>{title}</Text>
        <Text style={{ fontSize: 12, fontFamily: "Inter_400Regular", color: colors.mutedForeground, marginTop: 2 }}>{desc}</Text>
      </View>
      <Feather name="chevron-right" size={18} color={colors.mutedForeground} />
    </TouchableOpacity>
  );
}

function CreditPanel({ colors, insets, onBack, topPad }: any) {
  const [userId, setUserId] = useState("");
  const [coin, setCoin] = useState("BTC");
  const [amount, setAmount] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleCredit = async () => {
    if (!userId.trim()) { Alert.alert("Required", "Enter a user ID."); return; }
    if (!amount || parseFloat(amount) <= 0) { Alert.alert("Required", "Enter a valid amount."); return; }
    setSubmitting(true);
    try {
      const res = await adminFetch("/api/admin/credit", {
        method: "POST",
        body: JSON.stringify({ userId: userId.trim(), coin, amount: parseFloat(amount) }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed");
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      Alert.alert("Success", `Credited ${amount} ${coin} to user ${userId.trim()}.`);
      setUserId(""); setAmount("");
    } catch (e: any) {
      Alert.alert("Error", e.message);
    } finally { setSubmitting(false); }
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: topPad, backgroundColor: colors.card, borderBottomColor: colors.border }]}>
        <TouchableOpacity onPress={onBack} style={styles.backBtn}><Feather name="arrow-left" size={20} color={colors.foreground} /></TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.foreground }]}>Credit User</Text>
        <View style={{ width: 40 }} />
      </View>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 14 }}>
        <View style={[styles.inputGroup, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.inputLabel, { color: colors.mutedForeground }]}>USER ID</Text>
          <TextInput
            style={[styles.inputField, { color: colors.foreground }]}
            placeholder="e.g. user_abc123"
            placeholderTextColor={colors.mutedForeground}
            value={userId}
            onChangeText={setUserId}
            autoCapitalize="none"
            autoCorrect={false}
          />
        </View>

        <View>
          <Text style={[styles.sectionLabel, { color: colors.mutedForeground, marginBottom: 8 }]}>SELECT COIN</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {COIN_OPTIONS.map((s) => (
              <TouchableOpacity key={s} onPress={() => setCoin(s)} style={[styles.chip, { backgroundColor: coin === s ? colors.primary : colors.card, borderColor: coin === s ? colors.primary : colors.border }]} activeOpacity={0.8}>
                <Text style={{ fontSize: 13, fontFamily: "Inter_600SemiBold", color: coin === s ? colors.primaryForeground : colors.foreground }}>{s}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        <View style={[styles.inputGroup, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.inputLabel, { color: colors.mutedForeground }]}>AMOUNT ({coin})</Text>
          <TextInput
            style={[styles.inputField, { color: colors.foreground }]}
            placeholder="0.0"
            placeholderTextColor={colors.mutedForeground}
            value={amount}
            onChangeText={setAmount}
            keyboardType="decimal-pad"
          />
        </View>

        <View style={{ backgroundColor: "#0ECB8112", borderRadius: 10, padding: 12, flexDirection: "row", gap: 8 }}>
          <Feather name="info" size={13} color="#0ECB81" style={{ marginTop: 1 }} />
          <Text style={{ flex: 1, fontSize: 12, fontFamily: "Inter_400Regular", color: "#0ECB81", lineHeight: 18 }}>
            This will immediately credit the user's available balance. Use this after confirming an on-chain deposit.
          </Text>
        </View>

        <TouchableOpacity style={[styles.btn, { backgroundColor: "#0ECB81", opacity: submitting ? 0.6 : 1 }]} onPress={handleCredit} disabled={submitting} activeOpacity={0.85}>
          {submitting ? <ActivityIndicator color="#fff" size="small" /> : <Text style={{ fontSize: 15, fontFamily: "Inter_700Bold", color: "#fff" }}>Credit Balance</Text>}
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}

type TradableCoinRow = { coin: string; enabled: boolean };

function TradableCoinsPanel({ colors, insets, onBack, topPad }: any) {
  const [coins, setCoins] = useState<TradableCoinRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [toggling, setToggling] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminFetch("/api/admin/tradable-coins");
      const data = await res.json();
      setCoins(data.coins ?? []);
    } catch { } finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const toggle = async (coin: string, currentEnabled: boolean) => {
    setToggling(coin);
    try {
      await adminFetch(`/api/admin/tradable-coins/${coin}`, {
        method: "POST",
        body: JSON.stringify({ enabled: !currentEnabled }),
      });
      setCoins((prev) => prev.map((c) => c.coin === coin ? { ...c, enabled: !currentEnabled } : c));
      Haptics.selectionAsync();
    } catch (e: any) {
      Alert.alert("Error", e.message);
    } finally { setToggling(null); }
  };

  const enabledCount = coins.filter((c) => c.enabled).length;

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: topPad, backgroundColor: colors.card, borderBottomColor: colors.border }]}>
        <TouchableOpacity onPress={onBack} style={styles.backBtn}><Feather name="arrow-left" size={20} color={colors.foreground} /></TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.foreground }]}>Tradable Coins</Text>
        <TouchableOpacity onPress={load} style={styles.backBtn}><Feather name="refresh-cw" size={18} color={colors.primary} /></TouchableOpacity>
      </View>

      <View style={{ paddingHorizontal: 16, paddingVertical: 12, backgroundColor: colors.card + "80", borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border }}>
        <Text style={{ fontSize: 13, fontFamily: "Inter_400Regular", color: colors.mutedForeground }}>
          <Text style={{ color: colors.success, fontFamily: "Inter_600SemiBold" }}>{enabledCount}</Text>
          {" of "}{coins.length} coins enabled — users can deposit enabled coins.{"\n"}Coins with user balances always show in wallets even when disabled.
        </Text>
      </View>

      {loading ? (
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}><ActivityIndicator color={colors.primary} size="large" /></View>
      ) : (
        <ScrollView contentContainerStyle={{ padding: 16, gap: 8 }}>
          {coins.map((item) => (
            <View key={item.coin} style={[styles.addrCard, { backgroundColor: colors.card, borderColor: colors.border, flexDirection: "row", alignItems: "center", paddingVertical: 14 }]}>
              <View style={[{ width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", marginRight: 14 }, { backgroundColor: (COIN_COLORS_ADMIN[item.coin] ?? "#848E9C") + "22" }]}>
                <Text style={{ fontSize: 12, fontFamily: "Inter_700Bold", color: COIN_COLORS_ADMIN[item.coin] ?? "#848E9C" }}>{item.coin}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 15, fontFamily: "Inter_600SemiBold", color: colors.foreground }}>{item.coin}</Text>
                <Text style={{ fontSize: 11, fontFamily: "Inter_400Regular", color: item.enabled ? colors.success : colors.mutedForeground, marginTop: 2 }}>
                  {item.enabled ? "Enabled — deposit & wallet" : "Disabled — hidden from deposit"}
                </Text>
              </View>
              {toggling === item.coin ? (
                <ActivityIndicator size="small" color={colors.primary} />
              ) : (
                <TouchableOpacity
                  onPress={() => toggle(item.coin, item.enabled)}
                  style={[
                    styles.toggleBtn,
                    { backgroundColor: item.enabled ? colors.success : colors.secondary, borderColor: item.enabled ? colors.success : colors.border },
                  ]}
                  activeOpacity={0.8}
                >
                  <View style={[styles.toggleKnob, { transform: [{ translateX: item.enabled ? 18 : 0 }], backgroundColor: "#fff" }]} />
                </TouchableOpacity>
              )}
            </View>
          ))}
        </ScrollView>
      )}
    </View>
  );
}

const COIN_COLORS_ADMIN: Record<string, string> = {
  BTC: "#F7931A", ETH: "#627EEA", BNB: "#F0B90B", USDT: "#26A17B", USDC: "#2775CA",
  SOL: "#9945FF", XRP: "#346AA9", ADA: "#0033AD", DOGE: "#C3A634", AVAX: "#E84142",
  TRX: "#EF0027", DOT: "#E6007A", MATIC: "#8247E5", LINK: "#2A5ADA", LTC: "#BFBBBB",
  ATOM: "#6F7390", UNI: "#FF007A", NEAR: "#00C08B", ARB: "#28A0F0", OP: "#FF0420",
  APT: "#2AA3EF", SUI: "#6FBCF0", INJ: "#00F2FE",
};

function UserAddressesPanel({ colors, insets, onBack, topPad }: any) {
  const [rows, setRows] = useState<UserAddressRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterCoin, setFilterCoin] = useState("");
  const [copied, setCopied] = useState<number | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const url = filterCoin ? `/api/admin/user-deposit-addresses?coin=${filterCoin}` : "/api/admin/user-deposit-addresses";
      const res = await adminFetch(url);
      const data = await res.json();
      setRows(data.addresses ?? []);
    } catch { } finally { setLoading(false); }
  }, [filterCoin]);

  useEffect(() => { load(); }, [load]);

  const copyAddr = async (row: UserAddressRow) => {
    const { Clipboard } = await import("expo-clipboard");
    await Clipboard.setStringAsync(row.address);
    setCopied(row.id);
    setTimeout(() => setCopied(null), 2000);
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: topPad, backgroundColor: colors.card, borderBottomColor: colors.border }]}>
        <TouchableOpacity onPress={onBack} style={styles.backBtn}><Feather name="arrow-left" size={20} color={colors.foreground} /></TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.foreground }]}>User Deposit Addresses</Text>
        <TouchableOpacity onPress={load} style={styles.backBtn}><Feather name="refresh-cw" size={18} color={colors.primary} /></TouchableOpacity>
      </View>

      <View style={{ paddingHorizontal: 16, paddingTop: 12 }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingBottom: 12 }}>
          {["", ...COIN_OPTIONS].map((s) => (
            <TouchableOpacity key={s || "all"} onPress={() => setFilterCoin(s)} style={[styles.chip, { backgroundColor: filterCoin === s ? colors.primary : colors.card, borderColor: filterCoin === s ? colors.primary : colors.border }]} activeOpacity={0.8}>
              <Text style={{ fontSize: 12, fontFamily: "Inter_600SemiBold", color: filterCoin === s ? colors.primaryForeground : colors.foreground }}>{s || "All"}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {loading ? (
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}><ActivityIndicator color={colors.primary} size="large" /></View>
      ) : (
        <ScrollView contentContainerStyle={{ padding: 16, gap: 10 }}>
          {rows.length === 0 ? (
            <View style={{ alignItems: "center", paddingVertical: 48, gap: 10 }}>
              <Feather name="users" size={40} color={colors.border} />
              <Text style={{ fontSize: 15, fontFamily: "Inter_600SemiBold", color: colors.foreground }}>No addresses generated yet</Text>
              <Text style={{ fontSize: 13, fontFamily: "Inter_400Regular", color: colors.mutedForeground, textAlign: "center" }}>
                Addresses appear here once users open the deposit flow.
              </Text>
            </View>
          ) : (
            rows.map((row) => (
              <View key={row.id} style={[styles.addrCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                    <View style={[styles.coinBadge, { backgroundColor: colors.secondary }]}>
                      <Text style={{ fontSize: 11, fontFamily: "Inter_700Bold", color: colors.foreground }}>{row.coin}</Text>
                    </View>
                    <Text style={{ fontSize: 11, fontFamily: "Inter_400Regular", color: colors.mutedForeground }}>{row.network}</Text>
                  </View>
                  <Text style={{ fontSize: 10, fontFamily: "Inter_400Regular", color: colors.mutedForeground }}>
                    {new Date(row.created_at).toLocaleDateString()}
                  </Text>
                </View>
                <Text style={{ fontSize: 11, fontFamily: "Inter_500Medium", color: colors.mutedForeground, marginBottom: 4 }}>
                  User: <Text style={{ color: colors.foreground }}>{row.user_id}</Text>
                </Text>
                <TouchableOpacity
                  style={{ backgroundColor: colors.secondary, borderRadius: 8, padding: 10, flexDirection: "row", alignItems: "center", gap: 8 }}
                  onPress={() => copyAddr(row)}
                  activeOpacity={0.8}
                >
                  <Text style={{ flex: 1, fontSize: 12, fontFamily: "Inter_400Regular", color: colors.foreground }} numberOfLines={1}>
                    {row.address}
                  </Text>
                  <Feather name={copied === row.id ? "check" : "copy"} size={14} color={copied === row.id ? "#0ECB81" : colors.primary} />
                </TouchableOpacity>
                {row.memo ? (
                  <Text style={{ fontSize: 11, fontFamily: "Inter_400Regular", color: "#F0B90B", marginTop: 6 }}>
                    Memo/Tag: {row.memo}
                  </Text>
                ) : null}
              </View>
            ))
          )}
        </ScrollView>
      )}
    </View>
  );
}

function AddressesPanel({ colors, insets, onBack, topPad }: any) {
  const [addresses, setAddresses] = useState<AddressRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState(false);
  const [coin, setCoin] = useState("BTC");
  const [network, setNetwork] = useState("");
  const [address, setAddress] = useState("");
  const [memo, setMemo] = useState("");
  const [label, setLabel] = useState("");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminFetch("/api/admin/deposit-addresses");
      const data = await res.json();
      setAddresses(data.addresses ?? []);
    } catch { } finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleSave = async () => {
    if (!network.trim() || !address.trim()) { Alert.alert("Required", "Network and address are required."); return; }
    setSaving(true);
    try {
      const res = await adminFetch("/api/admin/deposit-addresses", {
        method: "POST",
        body: JSON.stringify({ coin, network: network.trim(), address: address.trim(), memo: memo.trim() || undefined, label: label.trim() || undefined }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed");
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      Alert.alert("Saved", `${coin} (${network}) address saved.`);
      setNetwork(""); setAddress(""); setMemo(""); setLabel("");
      setAdding(false);
      await load();
    } catch (e: any) {
      Alert.alert("Error", e.message);
    } finally { setSaving(false); }
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: topPad, backgroundColor: colors.card, borderBottomColor: colors.border }]}>
        <TouchableOpacity onPress={() => { if (adding) setAdding(false); else onBack(); }} style={styles.backBtn}>
          <Feather name="arrow-left" size={20} color={colors.foreground} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.foreground }]}>{adding ? "Add Hot Wallet" : "Admin Hot Wallet"}</Text>
        {!adding ? (
          <TouchableOpacity onPress={() => setAdding(true)} style={styles.backBtn}>
            <Feather name="plus" size={22} color={colors.primary} />
          </TouchableOpacity>
        ) : <View style={{ width: 40 }} />}
      </View>

      {adding ? (
        <ScrollView contentContainerStyle={{ padding: 16, gap: 14 }}>
          <View>
            <Text style={[styles.sectionLabel, { color: colors.mutedForeground, marginBottom: 8 }]}>COIN</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
              {COIN_OPTIONS.map((s) => (
                <TouchableOpacity key={s} onPress={() => setCoin(s)} style={[styles.chip, { backgroundColor: coin === s ? colors.primary : colors.card, borderColor: coin === s ? colors.primary : colors.border }]} activeOpacity={0.8}>
                  <Text style={{ fontSize: 13, fontFamily: "Inter_600SemiBold", color: coin === s ? colors.primaryForeground : colors.foreground }}>{s}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
          <InputField label="NETWORK (e.g. Bitcoin, ERC-20, BEP-20)" value={network} onChange={setNetwork} placeholder="Network identifier" colors={colors} />
          <InputField label="LABEL (optional, shown to user)" value={label} onChange={setLabel} placeholder="e.g. Bitcoin Mainnet" colors={colors} />
          <InputField label="WALLET ADDRESS" value={address} onChange={setAddress} placeholder="Deposit wallet address" colors={colors} autoCapitalize="none" />
          <InputField label="MEMO / TAG (optional)" value={memo} onChange={setMemo} placeholder="Required for XRP, XLM, ATOM, etc." colors={colors} autoCapitalize="none" />
          <TouchableOpacity style={[styles.btn, { backgroundColor: "#F0B90B", opacity: saving ? 0.6 : 1 }]} onPress={handleSave} disabled={saving} activeOpacity={0.85}>
            {saving ? <ActivityIndicator color="#000" size="small" /> : <Text style={{ fontSize: 15, fontFamily: "Inter_700Bold", color: "#000" }}>Save Address</Text>}
          </TouchableOpacity>
        </ScrollView>
      ) : loading ? (
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
          <ActivityIndicator color={colors.primary} size="large" />
        </View>
      ) : (
        <ScrollView contentContainerStyle={{ padding: 16, gap: 10 }}>
          {addresses.length === 0 ? (
            <View style={{ alignItems: "center", paddingVertical: 48, gap: 10 }}>
              <Feather name="map-pin" size={40} color={colors.border} />
              <Text style={{ fontSize: 15, fontFamily: "Inter_600SemiBold", color: colors.foreground }}>No addresses yet</Text>
              <Text style={{ fontSize: 13, fontFamily: "Inter_400Regular", color: colors.mutedForeground, textAlign: "center" }}>
                Tap + to add your first deposit address.
              </Text>
            </View>
          ) : (
            addresses.map((a) => (
              <View key={a.id} style={[styles.addrCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 6 }}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                    <View style={[styles.coinBadge, { backgroundColor: colors.secondary }]}>
                      <Text style={{ fontSize: 12, fontFamily: "Inter_700Bold", color: colors.foreground }}>{a.coin}</Text>
                    </View>
                    <Text style={{ fontSize: 12, fontFamily: "Inter_400Regular", color: colors.mutedForeground }}>{a.label ?? a.network}</Text>
                  </View>
                </View>
                <Text style={{ fontSize: 12, fontFamily: "Inter_400Regular", color: colors.foreground, letterSpacing: 0.2 }} numberOfLines={1}>
                  {a.address}
                </Text>
                {a.memo ? <Text style={{ fontSize: 11, fontFamily: "Inter_400Regular", color: "#F0B90B", marginTop: 4 }}>Memo: {a.memo}</Text> : null}
              </View>
            ))
          )}
        </ScrollView>
      )}
    </View>
  );
}

function DepositsPanel({ colors, insets, onBack, topPad }: any) {
  const [rows, setRows] = useState<DepositRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    adminFetch("/api/admin/deposits").then((r) => r.json()).then((d) => setRows(d.deposits ?? [])).catch(() => {}).finally(() => setLoading(false));
  }, []);

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: topPad, backgroundColor: colors.card, borderBottomColor: colors.border }]}>
        <TouchableOpacity onPress={onBack} style={styles.backBtn}><Feather name="arrow-left" size={20} color={colors.foreground} /></TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.foreground }]}>Deposit Requests</Text>
        <View style={{ width: 40 }} />
      </View>
      {loading ? (
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}><ActivityIndicator color={colors.primary} size="large" /></View>
      ) : (
        <ScrollView contentContainerStyle={{ padding: 16, gap: 10 }}>
          {rows.length === 0 ? (
            <View style={{ alignItems: "center", paddingVertical: 48, gap: 10 }}>
              <Feather name="inbox" size={40} color={colors.border} />
              <Text style={{ fontSize: 15, fontFamily: "Inter_600SemiBold", color: colors.foreground }}>No deposit requests</Text>
            </View>
          ) : (
            rows.map((row) => (
              <View key={row.id} style={[styles.addrCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                  <View style={{ flexDirection: "row", gap: 8, alignItems: "center" }}>
                    <View style={[styles.coinBadge, { backgroundColor: colors.secondary }]}>
                      <Text style={{ fontSize: 11, fontFamily: "Inter_700Bold", color: colors.foreground }}>{row.coin}</Text>
                    </View>
                    <Text style={{ fontSize: 14, fontFamily: "Inter_600SemiBold", color: colors.foreground }}>{row.amount}</Text>
                  </View>
                  <StatusBadge status={row.status} />
                </View>
                <Text style={{ fontSize: 11, fontFamily: "Inter_400Regular", color: colors.mutedForeground, marginTop: 6 }}>
                  User: {row.user_id}
                </Text>
                <Text style={{ fontSize: 11, fontFamily: "Inter_400Regular", color: colors.mutedForeground }}>
                  Network: {row.network} · {new Date(row.created_at).toLocaleString()}
                </Text>
              </View>
            ))
          )}
        </ScrollView>
      )}
    </View>
  );
}

function WithdrawalsPanel({ colors, insets, onBack, topPad }: any) {
  const [rows, setRows] = useState<WithdrawalRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState<number | null>(null);

  const load = useCallback(() => {
    setLoading(true);
    adminFetch("/api/admin/withdrawals").then((r) => r.json()).then((d) => setRows(d.withdrawals ?? [])).catch(() => {}).finally(() => setLoading(false));
  }, []);

  useEffect(() => { load(); }, [load]);

  const approve = (id: number) => Alert.alert("Approve Withdrawal", "Mark this as approved/processed?", [
    { text: "Cancel", style: "cancel" },
    { text: "Approve", onPress: async () => {
      setProcessing(id);
      try {
        const res = await adminFetch(`/api/admin/withdrawals/${id}/approve`, { method: "POST" });
        if (!res.ok) { const d = await res.json(); throw new Error(d.error ?? "Failed"); }
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        load();
      } catch (e: any) { Alert.alert("Error", e.message); }
      finally { setProcessing(null); }
    }},
  ]);

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: topPad, backgroundColor: colors.card, borderBottomColor: colors.border }]}>
        <TouchableOpacity onPress={onBack} style={styles.backBtn}><Feather name="arrow-left" size={20} color={colors.foreground} /></TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.foreground }]}>Withdrawal Requests</Text>
        <View style={{ width: 40 }} />
      </View>
      {loading ? (
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}><ActivityIndicator color={colors.primary} size="large" /></View>
      ) : (
        <ScrollView contentContainerStyle={{ padding: 16, gap: 10 }}>
          {rows.length === 0 ? (
            <View style={{ alignItems: "center", paddingVertical: 48, gap: 10 }}>
              <Feather name="inbox" size={40} color={colors.border} />
              <Text style={{ fontSize: 15, fontFamily: "Inter_600SemiBold", color: colors.foreground }}>No withdrawal requests</Text>
            </View>
          ) : (
            rows.map((row) => (
              <View key={row.id} style={[styles.addrCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                  <View style={{ flexDirection: "row", gap: 8, alignItems: "center" }}>
                    <View style={[styles.coinBadge, { backgroundColor: colors.secondary }]}>
                      <Text style={{ fontSize: 11, fontFamily: "Inter_700Bold", color: colors.foreground }}>{row.coin}</Text>
                    </View>
                    <Text style={{ fontSize: 14, fontFamily: "Inter_600SemiBold", color: colors.foreground }}>{row.amount}</Text>
                  </View>
                  <StatusBadge status={row.status} />
                </View>
                <Text style={{ fontSize: 11, fontFamily: "Inter_400Regular", color: colors.mutedForeground, marginTop: 6 }} numberOfLines={1}>
                  To: {row.address}
                </Text>
                <Text style={{ fontSize: 11, fontFamily: "Inter_400Regular", color: colors.mutedForeground }}>
                  User: {row.user_id} · {new Date(row.created_at).toLocaleString()}
                </Text>
                {row.status === "pending" && (
                  <TouchableOpacity
                    style={[styles.approveBtn, { backgroundColor: "#0ECB8118", borderColor: "#0ECB8140", opacity: processing === row.id ? 0.6 : 1 }]}
                    onPress={() => approve(row.id)}
                    disabled={processing === row.id}
                    activeOpacity={0.8}
                  >
                    {processing === row.id ? <ActivityIndicator color="#0ECB81" size="small" /> : (
                      <>
                        <Feather name="check" size={14} color="#0ECB81" />
                        <Text style={{ fontSize: 13, fontFamily: "Inter_600SemiBold", color: "#0ECB81" }}>Mark Approved</Text>
                      </>
                    )}
                  </TouchableOpacity>
                )}
              </View>
            ))
          )}
        </ScrollView>
      )}
    </View>
  );
}

function InputField({ label, value, onChange, placeholder, colors, autoCapitalize }: any) {
  return (
    <View style={[styles.inputGroup, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <Text style={[styles.inputLabel, { color: colors.mutedForeground }]}>{label}</Text>
      <TextInput
        style={[styles.inputField, { color: colors.foreground }]}
        placeholder={placeholder}
        placeholderTextColor={colors.mutedForeground}
        value={value}
        onChangeText={onChange}
        autoCapitalize={autoCapitalize ?? "sentences"}
        autoCorrect={false}
      />
    </View>
  );
}

function StatusBadge({ status }: { status: string }) {
  const color = status === "pending" ? "#F0B90B" : status === "approved" ? "#0ECB81" : "#F6465D";
  return (
    <View style={{ backgroundColor: color + "18", borderRadius: 8, paddingHorizontal: 10, paddingVertical: 3 }}>
      <Text style={{ fontSize: 11, fontFamily: "Inter_600SemiBold", color, textTransform: "capitalize" }}>{status}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: { flexDirection: "row", alignItems: "center", paddingHorizontal: 16, paddingBottom: 14, borderBottomWidth: StyleSheet.hairlineWidth },
  backBtn: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  headerTitle: { flex: 1, fontSize: 17, fontFamily: "Inter_700Bold", textAlign: "center" },
  iconCircle: { width: 72, height: 72, borderRadius: 22, alignItems: "center", justifyContent: "center" },
  input: { borderWidth: 1, borderRadius: 12, padding: 14, fontSize: 15, fontFamily: "Inter_400Regular" },
  btn: { borderRadius: 14, paddingVertical: 15, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 8 },
  sectionLabel: { fontSize: 11, fontFamily: "Inter_600SemiBold", letterSpacing: 0.8, marginLeft: 4 },
  menuCard: { flexDirection: "row", alignItems: "center", gap: 14, padding: 16, borderRadius: 16, borderWidth: StyleSheet.hairlineWidth },
  menuIcon: { width: 48, height: 48, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 10, borderWidth: 1 },
  inputGroup: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 12, paddingHorizontal: 14, paddingTop: 10, paddingBottom: 12 },
  inputLabel: { fontSize: 10, fontFamily: "Inter_600SemiBold", letterSpacing: 0.8, marginBottom: 6 },
  inputField: { fontSize: 14, fontFamily: "Inter_400Regular" },
  addrCard: { borderRadius: 14, borderWidth: StyleSheet.hairlineWidth, padding: 14 },
  coinBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  approveBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, marginTop: 10, borderRadius: 10, paddingVertical: 10, borderWidth: 1 },
  toggleBtn: { width: 44, height: 26, borderRadius: 13, borderWidth: 1, justifyContent: "center", paddingHorizontal: 3 },
  toggleKnob: { width: 20, height: 20, borderRadius: 10 },
});
