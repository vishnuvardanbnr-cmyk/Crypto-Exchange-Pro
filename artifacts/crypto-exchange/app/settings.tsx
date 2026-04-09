import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useRouter } from "expo-router";
import React, { useState } from "react";
import {
  Alert,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "@/context/ThemeContext";
import { useAuth, AuthMethod } from "@/context/AuthContext";
import { useBinance } from "@/context/BinanceContext";
import { useKraken } from "@/context/KrakenContext";
import { useActiveExchange, EXCHANGE_META, ExchangeId } from "@/context/ActiveExchangeContext";

const CURRENCIES = ["USD", "EUR", "GBP", "JPY", "AUD", "CAD", "CHF", "CNY", "SGD", "INR"];
const LANGUAGES = [
  { code: "en", label: "English" },
  { code: "zh", label: "中文" },
  { code: "es", label: "Español" },
  { code: "fr", label: "Français" },
  { code: "de", label: "Deutsch" },
  { code: "ja", label: "日本語" },
  { code: "ko", label: "한국어" },
  { code: "pt", label: "Português" },
];

const METHOD_META: Record<AuthMethod, { icon: string; label: string; iconColor: string }> = {
  email: { icon: "mail", label: "Email & Password", iconColor: "#628EEA" },
  google: { icon: "globe", label: "Google", iconColor: "#EA4335" },
  apple: { icon: "smartphone", label: "Apple", iconColor: "#848E9C" },
  phone: { icon: "phone", label: "Phone Number", iconColor: "#0ECB81" },
};

function Row({ icon, iconColor, label, value, onPress, danger, right }: {
  icon: string; iconColor?: string; label: string; value?: string;
  onPress?: () => void; danger?: boolean; right?: React.ReactNode;
}) {
  const { colors } = useTheme();
  const ic = danger ? "#F6465D" : (iconColor ?? colors.primary);
  return (
    <TouchableOpacity style={[styles.row, { borderBottomColor: colors.border }]} onPress={onPress} activeOpacity={onPress ? 0.7 : 1} disabled={!onPress}>
      <View style={[styles.rowIcon, { backgroundColor: ic + "18" }]}>
        <Feather name={icon as any} size={15} color={ic} />
      </View>
      <Text style={[styles.rowLabel, { color: danger ? "#F6465D" : colors.foreground }]}>{label}</Text>
      {right ?? (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          {value && <Text style={[styles.rowValue, { color: colors.mutedForeground }]}>{value}</Text>}
          {onPress && <Feather name="chevron-right" size={15} color={colors.mutedForeground} />}
        </View>
      )}
    </TouchableOpacity>
  );
}

function SwitchRow({ icon, iconColor, label, value, onChange }: { icon: string; iconColor?: string; label: string; value: boolean; onChange: (v: boolean) => void }) {
  const { colors } = useTheme();
  const ic = iconColor ?? colors.primary;
  return (
    <View style={[styles.row, { borderBottomColor: colors.border }]}>
      <View style={[styles.rowIcon, { backgroundColor: ic + "18" }]}>
        <Feather name={icon as any} size={15} color={ic} />
      </View>
      <Text style={[styles.rowLabel, { color: colors.foreground }]}>{label}</Text>
      <Switch value={value} onValueChange={(v) => { Haptics.selectionAsync(); onChange(v); }} trackColor={{ false: colors.border, true: colors.primary }} thumbColor={Platform.OS === "android" ? "#fff" : undefined} />
    </View>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={{ marginBottom: 4 }}>
      <Text style={[styles.sectionTitle, { color: colors.mutedForeground }]}>{title}</Text>
      <View style={[styles.sectionCard, { backgroundColor: colors.card, borderColor: colors.border }]}>{children}</View>
    </View>
  );
}

function PickerScreen({ title, options, selected, onSelect, onBack }: { title: string; options: { label: string; value: string }[]; selected: string; onSelect: (v: string) => void; onBack: () => void }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const topPad = Platform.OS === "web" ? 20 : insets.top + 8;
  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <View style={[styles.pageHeader, { paddingTop: topPad, backgroundColor: colors.card, borderBottomColor: colors.border }]}>
        <TouchableOpacity onPress={onBack} style={styles.backBtn}><Feather name="arrow-left" size={20} color={colors.foreground} /></TouchableOpacity>
        <Text style={[styles.pageTitle, { color: colors.foreground }]}>{title}</Text>
        <View style={{ width: 40 }} />
      </View>
      <ScrollView>
        {options.map((o, i) => (
          <TouchableOpacity key={o.value} style={[styles.pickerRow, { borderBottomColor: colors.border, backgroundColor: selected === o.value ? colors.primary + "10" : "transparent" }]} onPress={() => { onSelect(o.value); Haptics.selectionAsync(); }}>
            <Text style={[styles.pickerLabel, { color: selected === o.value ? colors.primary : colors.foreground }]}>{o.label}</Text>
            {selected === o.value && <Feather name="check" size={17} color={colors.primary} />}
          </TouchableOpacity>
        ))}
      </ScrollView>
    </View>
  );
}

export default function SettingsScreen() {
  const { colors, toggleScheme, scheme } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user, updateUser, logout, linkAccount, unlinkAccount } = useAuth();
  const topPad = Platform.OS === "web" ? 20 : insets.top + 8;
  const [editName, setEditName] = useState(false);
  const [nameInput, setNameInput] = useState(user?.displayName ?? "");
  const [picker, setPicker] = useState<null | "currency" | "language">(null);
  const { isConnected: binanceConnected, credentials: binanceCreds, saveCredentials: saveBinance, clearCredentials: clearBinance, testConnection: testBinance } = useBinance();
  const { isConnected: krakenConnected, credentials: krakenCreds, saveCredentials: saveKraken, clearCredentials: clearKraken, testConnection: testKraken } = useKraken();
  const { activeExchange, setActiveExchange } = useActiveExchange();

  const [expandedExchange, setExpandedExchange] = useState<ExchangeId | null>(null);
  const [apiKey, setApiKey] = useState("");
  const [apiSecret, setApiSecret] = useState("");
  const [apiTesting, setApiTesting] = useState(false);
  const [apiTestResult, setApiTestResult] = useState<{ success: boolean; msg: string } | null>(null);

  const handleConnectExchange = async (id: ExchangeId) => {
    if (!apiKey.trim() || !apiSecret.trim()) {
      Alert.alert("Required", "Enter both API Key and API Secret.");
      return;
    }
    setApiTesting(true);
    setApiTestResult(null);
    const creds = { apiKey: apiKey.trim(), apiSecret: apiSecret.trim() };
    const result = id === "binance" ? await testBinance(creds) : await testKraken(creds);
    setApiTesting(false);
    if (result.success) {
      if (id === "binance") await saveBinance(creds);
      else await saveKraken(creds);
      await setActiveExchange(id);
      setApiTestResult({ success: true, msg: `Connected! ${result.balances?.length ?? 0} asset(s) with balance.` });
      setExpandedExchange(null);
      setApiKey("");
      setApiSecret("");
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } else {
      setApiTestResult({ success: false, msg: result.error ?? "Connection failed" });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    }
  };

  const handleDisconnect = (id: ExchangeId) => Alert.alert(`Disconnect ${EXCHANGE_META[id].name}`, "Remove your API credentials from this device?", [
    { text: "Cancel", style: "cancel" },
    { text: "Disconnect", style: "destructive", onPress: async () => {
      if (id === "binance") await clearBinance();
      else await clearKraken();
      setApiTestResult(null);
      setExpandedExchange(null);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    }},
  ]);

  const handleLogout = () => Alert.alert("Sign Out", "Are you sure you want to sign out?", [
    { text: "Cancel", style: "cancel" },
    { text: "Sign Out", style: "destructive", onPress: async () => { await logout(); router.replace("/auth"); } },
  ]);

  const handleLink = async (method: AuthMethod) => {
    const id = method === "email" ? (user?.email ?? "linked@example.com") : method === "phone" ? "+10000000000" : `${method}_${Date.now()}`;
    try { await linkAccount(method, id); Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success); Alert.alert("Linked", `${METHOD_META[method].label} linked to your account.`); }
    catch (e: any) { Alert.alert("Error", e.message); }
  };

  const handleUnlink = (method: AuthMethod) => Alert.alert("Unlink", `Remove ${METHOD_META[method].label}?`, [
    { text: "Cancel", style: "cancel" },
    { text: "Unlink", style: "destructive", onPress: async () => { try { await unlinkAccount(method); } catch (e: any) { Alert.alert("Error", e.message); } } },
  ]);

  if (picker === "currency") return <PickerScreen title="Currency" options={CURRENCIES.map((c) => ({ label: c, value: c }))} selected={user?.currency ?? "USD"} onSelect={async (v) => { await updateUser({ currency: v }); setPicker(null); }} onBack={() => setPicker(null)} />;
  if (picker === "language") return <PickerScreen title="Language" options={LANGUAGES.map((l) => ({ label: l.label, value: l.code }))} selected={user?.language ?? "en"} onSelect={async (v) => { await updateUser({ language: v }); setPicker(null); }} onBack={() => setPicker(null)} />;

  if (!user) {
    return (
      <View style={[styles.screen, { backgroundColor: colors.background }]}>
        <View style={[styles.pageHeader, { paddingTop: topPad, backgroundColor: colors.card, borderBottomColor: colors.border }]}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}><Feather name="arrow-left" size={20} color={colors.foreground} /></TouchableOpacity>
          <Text style={[styles.pageTitle, { color: colors.foreground }]}>Settings</Text>
          <View style={{ width: 40 }} />
        </View>
        <View style={styles.guestCenter}>
          <View style={[styles.guestIconCircle, { backgroundColor: colors.secondary }]}>
            <Feather name="user" size={36} color={colors.mutedForeground} />
          </View>
          <Text style={[styles.guestTitle, { color: colors.foreground }]}>Not Signed In</Text>
          <Text style={[styles.guestSub, { color: colors.mutedForeground }]}>Sign in to access your profile, security settings, and linked accounts.</Text>
          <TouchableOpacity style={[styles.signInBtn, { backgroundColor: colors.primary }]} onPress={() => router.push("/auth")} activeOpacity={0.85}>
            <Text style={[styles.signInBtnText, { color: colors.primaryForeground }]}>Sign In</Text>
          </TouchableOpacity>
          <View style={{ marginTop: 32, width: "100%", gap: 10 }}>
            <Section title="EXCHANGE ADMIN">
              <View style={{ paddingHorizontal: 16, paddingTop: 14, paddingBottom: 6, gap: 14 }}>
                <View style={{ gap: 6 }}>
                  <Text style={{ fontSize: 10, fontFamily: "Inter_600SemiBold", color: colors.mutedForeground, letterSpacing: 0.6 }}>ACTIVE EXCHANGE</Text>
                  <View style={{ flexDirection: "row", gap: 8 }}>
                    {(["binance", "kraken"] as ExchangeId[]).map((id) => {
                      const meta = EXCHANGE_META[id];
                      const isActive = activeExchange === id;
                      const connected = id === "binance" ? binanceConnected : krakenConnected;
                      return (
                        <TouchableOpacity key={id} onPress={async () => { await setActiveExchange(id); Haptics.selectionAsync(); }} activeOpacity={0.8}
                          style={{ flex: 1, borderRadius: 12, borderWidth: 1.5, borderColor: isActive ? meta.color : colors.border, backgroundColor: isActive ? meta.color + "12" : colors.background, padding: 12, gap: 6 }}>
                          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
                            <View style={{ width: 28, height: 28, borderRadius: 8, backgroundColor: meta.color + "20", alignItems: "center", justifyContent: "center" }}>
                              <Text style={{ fontSize: 13, fontFamily: "Inter_700Bold", color: meta.color }}>{meta.logo}</Text>
                            </View>
                            {isActive && <Feather name="check-circle" size={14} color={meta.color} />}
                          </View>
                          <Text style={{ fontSize: 13, fontFamily: "Inter_700Bold", color: isActive ? meta.color : colors.foreground }}>{meta.name}</Text>
                          <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                            <View style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: connected ? "#0ECB81" : colors.border }} />
                            <Text style={{ fontSize: 10, fontFamily: "Inter_400Regular", color: connected ? "#0ECB81" : colors.mutedForeground }}>
                              {connected ? "Connected" : "Not linked"}
                            </Text>
                          </View>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>
                <View style={{ height: 4 }} />
              </View>
            </Section>
            <Section title="GENERAL">
              <Row icon="message-circle" iconColor="#628EEA" label="Contact Support" onPress={() => router.push("/support")} />
              <Row icon="file-text" iconColor="#9945FF" label="Terms & Conditions" onPress={() => router.push("/terms")} />
              <Row icon="moon" iconColor="#848E9C" label={scheme === "dark" ? "Light Mode" : "Dark Mode"} onPress={toggleScheme} />
            </Section>
          </View>
        </View>
      </View>
    );
  }

  const linkedMethods = user.linkedAccounts.map((a) => a.method);
  const allMethods: AuthMethod[] = ["email", "google", "apple", "phone"];

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <View style={[styles.pageHeader, { paddingTop: topPad, backgroundColor: colors.card, borderBottomColor: colors.border }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}><Feather name="arrow-left" size={20} color={colors.foreground} /></TouchableOpacity>
        <Text style={[styles.pageTitle, { color: colors.foreground }]}>Settings</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView contentContainerStyle={{ paddingBottom: 48 }} showsVerticalScrollIndicator={false}>
        <View style={[styles.profileCard, { backgroundColor: colors.card, borderBottomColor: colors.border }]}>
          <View style={[styles.avatarBig, { backgroundColor: colors.primary }]}>
            <Text style={styles.avatarBigText}>{(user.displayName ?? "?")[0].toUpperCase()}</Text>
          </View>
          <View style={{ flex: 1 }}>
            {editName ? (
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <TextInput style={[styles.nameInput, { color: colors.foreground, borderColor: colors.primary, flex: 1 }]} value={nameInput} onChangeText={setNameInput} autoFocus returnKeyType="done" onSubmitEditing={async () => { await updateUser({ displayName: nameInput }); setEditName(false); }} />
                <TouchableOpacity onPress={async () => { await updateUser({ displayName: nameInput }); setEditName(false); }}>
                  <View style={[styles.saveBtn, { backgroundColor: colors.primary }]}><Text style={[styles.saveBtnText, { color: colors.primaryForeground }]}>Save</Text></View>
                </TouchableOpacity>
              </View>
            ) : (
              <TouchableOpacity onPress={() => setEditName(true)} style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                <Text style={[styles.profileName, { color: colors.foreground }]}>{user.displayName}</Text>
                <Feather name="edit-2" size={13} color={colors.mutedForeground} />
              </TouchableOpacity>
            )}
            <Text style={[styles.profileSub, { color: colors.mutedForeground }]}>{user.email || user.phone || user.primaryMethod}</Text>
            <View style={[styles.memberBadge, { backgroundColor: colors.primary + "15" }]}>
              <Feather name="star" size={10} color={colors.primary} />
              <Text style={[styles.memberBadgeText, { color: colors.primary }]}>Member since {new Date(user.createdAt).toLocaleDateString(undefined, { month: "short", year: "numeric" })}</Text>
            </View>
          </View>
        </View>

        <View style={{ padding: 16, gap: 4 }}>
          <Section title="NOTIFICATIONS">
            <SwitchRow icon="bell" iconColor="#F0B90B" label="Push Notifications" value={user.notificationsEnabled} onChange={(v) => updateUser({ notificationsEnabled: v })} />
            <SwitchRow icon="trending-up" iconColor="#0ECB81" label="Price Alerts" value={user.priceAlertsEnabled} onChange={(v) => updateUser({ priceAlertsEnabled: v })} />
          </Section>

          <Section title="SECURITY">
            <SwitchRow icon="shield" iconColor="#628EEA" label="Two-Factor Authentication" value={user.twoFactorEnabled} onChange={(v) => { updateUser({ twoFactorEnabled: v }); if (v) Alert.alert("2FA Enabled", "Two-factor authentication is now active."); }} />
            <Row icon="lock" iconColor="#9945FF" label="Change Password" onPress={() => Alert.alert("Reset Password", "A reset link will be sent to your email.\n\n(Demo mode)")} />
            <Row icon="clock" iconColor="#848E9C" label="Login History" value={new Date(user.lastLogin).toLocaleDateString()} onPress={() => Alert.alert("Last Login", new Date(user.lastLogin).toLocaleString())} />
          </Section>

          <Section title="LINKED ACCOUNTS">
            {allMethods.map((m) => {
              const linked = linkedMethods.includes(m);
              const meta = METHOD_META[m];
              return (
                <Row key={m} icon={meta.icon} iconColor={linked ? "#0ECB81" : colors.mutedForeground} label={meta.label}
                  right={
                    <TouchableOpacity style={[styles.linkBtn, { backgroundColor: linked ? "#F6465D15" : colors.primary + "15" }]} onPress={() => linked ? handleUnlink(m) : handleLink(m)}>
                      <Text style={[styles.linkBtnText, { color: linked ? "#F6465D" : colors.primary }]}>{linked ? "Unlink" : "Link"}</Text>
                    </TouchableOpacity>
                  }
                />
              );
            })}
          </Section>

          <Section title="PREFERENCES">
            <Row icon="dollar-sign" iconColor="#F0B90B" label="Display Currency" value={user.currency} onPress={() => setPicker("currency")} />
            <Row icon="globe" iconColor="#628EEA" label="Language" value={LANGUAGES.find((l) => l.code === user.language)?.label ?? user.language} onPress={() => setPicker("language")} />
            <Row icon="moon" iconColor="#848E9C" label={scheme === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode"} onPress={toggleScheme} />
          </Section>

          <Section title="EXCHANGE ADMIN">
            <View style={{ paddingHorizontal: 16, paddingTop: 14, paddingBottom: 6, gap: 14 }}>
              {/* Active exchange selector */}
              <View style={{ gap: 6 }}>
                <Text style={{ fontSize: 10, fontFamily: "Inter_600SemiBold", color: colors.mutedForeground, letterSpacing: 0.6 }}>ACTIVE EXCHANGE</Text>
                <View style={{ flexDirection: "row", gap: 8 }}>
                  {(["binance", "kraken"] as ExchangeId[]).map((id) => {
                    const meta = EXCHANGE_META[id];
                    const isActive = activeExchange === id;
                    const connected = id === "binance" ? binanceConnected : krakenConnected;
                    return (
                      <TouchableOpacity
                        key={id}
                        onPress={async () => { await setActiveExchange(id); Haptics.selectionAsync(); }}
                        activeOpacity={0.8}
                        style={{
                          flex: 1, borderRadius: 12, borderWidth: 1.5,
                          borderColor: isActive ? meta.color : colors.border,
                          backgroundColor: isActive ? meta.color + "12" : colors.background,
                          padding: 12, gap: 6,
                        }}
                      >
                        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
                          <View style={{ width: 28, height: 28, borderRadius: 8, backgroundColor: meta.color + "20", alignItems: "center", justifyContent: "center" }}>
                            <Text style={{ fontSize: 13, fontFamily: "Inter_700Bold", color: meta.color }}>{meta.logo}</Text>
                          </View>
                          {isActive && <Feather name="check-circle" size={14} color={meta.color} />}
                        </View>
                        <Text style={{ fontSize: 13, fontFamily: "Inter_700Bold", color: isActive ? meta.color : colors.foreground }}>{meta.name}</Text>
                        <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                          <View style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: connected ? "#0ECB81" : colors.border }} />
                          <Text style={{ fontSize: 10, fontFamily: "Inter_400Regular", color: connected ? "#0ECB81" : colors.mutedForeground }}>
                            {connected ? "Connected" : "Not linked"}
                          </Text>
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              {/* Per-exchange connection rows */}
              {(["binance", "kraken"] as ExchangeId[]).map((id) => {
                const meta = EXCHANGE_META[id];
                const connected = id === "binance" ? binanceConnected : krakenConnected;
                const creds = id === "binance" ? binanceCreds : krakenCreds;
                const isExpanded = expandedExchange === id;
                return (
                  <View key={id} style={{ gap: 8 }}>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                      <View style={[styles.rowIcon, { backgroundColor: connected ? "#0ECB8120" : meta.color + "18" }]}>
                        <Feather name={connected ? "check-circle" : "link"} size={15} color={connected ? "#0ECB81" : meta.color} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.rowLabel, { color: colors.foreground }]}>{meta.name}</Text>
                        <Text style={{ fontSize: 10, fontFamily: "Inter_400Regular", color: connected ? "#0ECB81" : colors.mutedForeground }}>
                          {connected ? `Connected · ${creds?.apiKey.slice(0, 8)}…` : meta.regulated}
                        </Text>
                      </View>
                      {connected ? (
                        <TouchableOpacity style={[styles.linkBtn, { backgroundColor: "#F6465D15" }]} onPress={() => handleDisconnect(id)}>
                          <Text style={[styles.linkBtnText, { color: "#F6465D" }]}>Remove</Text>
                        </TouchableOpacity>
                      ) : (
                        <TouchableOpacity
                          style={[styles.linkBtn, { backgroundColor: meta.color + "15" }]}
                          onPress={() => {
                            setExpandedExchange(isExpanded ? null : id);
                            setApiKey(""); setApiSecret(""); setApiTestResult(null);
                          }}
                        >
                          <Text style={[styles.linkBtnText, { color: meta.color }]}>{isExpanded ? "Cancel" : "Connect"}</Text>
                        </TouchableOpacity>
                      )}
                    </View>

                    {isExpanded && !connected && (
                      <View style={{ gap: 8, paddingLeft: 42 }}>
                        <View style={{ borderRadius: 10, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border, backgroundColor: colors.background, paddingHorizontal: 12, paddingVertical: 8 }}>
                          <Text style={{ fontSize: 10, fontFamily: "Inter_600SemiBold", color: colors.mutedForeground, marginBottom: 2 }}>API KEY</Text>
                          <TextInput
                            style={{ fontSize: 13, fontFamily: "Inter_400Regular", color: colors.foreground }}
                            placeholder={`Your ${meta.name} API Key`}
                            placeholderTextColor={colors.mutedForeground}
                            value={apiKey}
                            onChangeText={setApiKey}
                            autoCapitalize="none"
                            autoCorrect={false}
                          />
                        </View>
                        <View style={{ borderRadius: 10, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border, backgroundColor: colors.background, paddingHorizontal: 12, paddingVertical: 8 }}>
                          <Text style={{ fontSize: 10, fontFamily: "Inter_600SemiBold", color: colors.mutedForeground, marginBottom: 2 }}>API SECRET</Text>
                          <TextInput
                            style={{ fontSize: 13, fontFamily: "Inter_400Regular", color: colors.foreground }}
                            placeholder={`Your ${meta.name} API Secret`}
                            placeholderTextColor={colors.mutedForeground}
                            value={apiSecret}
                            onChangeText={setApiSecret}
                            secureTextEntry
                            autoCapitalize="none"
                            autoCorrect={false}
                          />
                        </View>
                        <TouchableOpacity
                          style={[{ borderRadius: 10, paddingVertical: 12, alignItems: "center", backgroundColor: meta.color }, apiTesting && { opacity: 0.65 }]}
                          onPress={() => handleConnectExchange(id)}
                          disabled={apiTesting}
                          activeOpacity={0.85}
                        >
                          <Text style={{ fontSize: 14, fontFamily: "Inter_700Bold", color: "#fff" }}>
                            {apiTesting ? "Connecting…" : `Connect ${meta.name}`}
                          </Text>
                        </TouchableOpacity>
                        {apiTestResult && expandedExchange === id && (
                          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                            <Feather name={apiTestResult.success ? "check-circle" : "alert-circle"} size={13} color={apiTestResult.success ? "#0ECB81" : "#F6465D"} />
                            <Text style={{ fontSize: 12, fontFamily: "Inter_400Regular", color: apiTestResult.success ? "#0ECB81" : "#F6465D", flex: 1 }}>{apiTestResult.msg}</Text>
                          </View>
                        )}
                        <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 6, backgroundColor: meta.color + "10", borderRadius: 8, padding: 8 }}>
                          <Feather name="shield" size={11} color={meta.color} style={{ marginTop: 1 }} />
                          <Text style={{ fontSize: 10, fontFamily: "Inter_400Regular", color: colors.mutedForeground, flex: 1, lineHeight: 15 }}>
                            Use a trade-only key. Never grant withdrawal permissions. Credentials stay on this device only.
                          </Text>
                        </View>
                      </View>
                    )}
                  </View>
                );
              })}
              <View style={{ height: 6 }} />
            </View>
          </Section>

          <Section title="ADMIN">
            <Row icon="shield" iconColor="#F0B90B" label="Admin Panel" onPress={() => router.push("/admin")} />
          </Section>

          <Section title="SUPPORT & LEGAL">
            <Row icon="message-circle" iconColor="#628EEA" label="Contact Support" onPress={() => router.push("/support")} />
            <Row icon="file-text" iconColor="#9945FF" label="Terms & Conditions" onPress={() => router.push("/terms")} />
            <Row icon="info" iconColor="#848E9C" label="App Version" value="1.0.0" />
          </Section>

          <TouchableOpacity style={[styles.logoutBtn, { backgroundColor: "#F6465D10", borderColor: "#F6465D25" }]} onPress={handleLogout} activeOpacity={0.85}>
            <Feather name="log-out" size={17} color="#F6465D" />
            <Text style={styles.logoutText}>Sign Out</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  pageHeader: { flexDirection: "row", alignItems: "center", paddingHorizontal: 16, paddingBottom: 14, borderBottomWidth: StyleSheet.hairlineWidth },
  backBtn: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  pageTitle: { flex: 1, fontSize: 17, fontFamily: "Inter_700Bold", textAlign: "center" },
  profileCard: { flexDirection: "row", alignItems: "flex-start", gap: 16, padding: 20, borderBottomWidth: StyleSheet.hairlineWidth },
  avatarBig: { width: 64, height: 64, borderRadius: 32, alignItems: "center", justifyContent: "center", flexShrink: 0 },
  avatarBigText: { fontSize: 26, fontFamily: "Inter_700Bold", color: "#fff" },
  profileName: { fontSize: 18, fontFamily: "Inter_700Bold" },
  profileSub: { fontSize: 13, fontFamily: "Inter_400Regular", marginTop: 2 },
  memberBadge: { flexDirection: "row", alignItems: "center", gap: 4, alignSelf: "flex-start", paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, marginTop: 6 },
  memberBadgeText: { fontSize: 10, fontFamily: "Inter_600SemiBold" },
  nameInput: { fontSize: 16, fontFamily: "Inter_600SemiBold", borderBottomWidth: 1.5, paddingVertical: 2 },
  saveBtn: { paddingHorizontal: 12, paddingVertical: 5, borderRadius: 8 },
  saveBtnText: { fontSize: 12, fontFamily: "Inter_700Bold" },
  sectionTitle: { fontSize: 11, fontFamily: "Inter_600SemiBold", letterSpacing: 0.8, marginBottom: 8, marginLeft: 4, marginTop: 16 },
  sectionCard: { borderRadius: 16, borderWidth: StyleSheet.hairlineWidth, overflow: "hidden" },
  row: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth },
  rowIcon: { width: 32, height: 32, borderRadius: 9, alignItems: "center", justifyContent: "center" },
  rowLabel: { flex: 1, fontSize: 14, fontFamily: "Inter_500Medium" },
  rowValue: { fontSize: 13, fontFamily: "Inter_400Regular" },
  linkBtn: { paddingHorizontal: 12, paddingVertical: 5, borderRadius: 8 },
  linkBtnText: { fontSize: 12, fontFamily: "Inter_700Bold" },
  logoutBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10, paddingVertical: 15, borderRadius: 14, borderWidth: 1, marginTop: 12 },
  logoutText: { fontSize: 15, fontFamily: "Inter_600SemiBold", color: "#F6465D" },
  guestCenter: { flex: 1, alignItems: "center", padding: 24 },
  guestIconCircle: { width: 88, height: 88, borderRadius: 28, alignItems: "center", justifyContent: "center", marginTop: 40, marginBottom: 16 },
  guestTitle: { fontSize: 22, fontFamily: "Inter_700Bold" },
  guestSub: { fontSize: 13, fontFamily: "Inter_400Regular", textAlign: "center", lineHeight: 20, marginTop: 6 },
  signInBtn: { paddingHorizontal: 40, paddingVertical: 14, borderRadius: 14, marginTop: 20 },
  signInBtnText: { fontSize: 15, fontFamily: "Inter_700Bold" },
  pickerRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 20, paddingVertical: 16, borderBottomWidth: StyleSheet.hairlineWidth },
  pickerLabel: { fontSize: 15, fontFamily: "Inter_500Medium" },
});
