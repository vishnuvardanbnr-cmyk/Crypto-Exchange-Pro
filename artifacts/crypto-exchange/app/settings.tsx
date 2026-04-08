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

function SettingRow({ icon, label, value, onPress, danger, showArrow = true }: { icon: string; label: string; value?: string; onPress?: () => void; danger?: boolean; showArrow?: boolean }) {
  const { colors } = useTheme();
  return (
    <TouchableOpacity style={[styles.row, { borderBottomColor: colors.border }]} onPress={onPress} activeOpacity={onPress ? 0.7 : 1} disabled={!onPress}>
      <View style={[styles.rowIcon, { backgroundColor: (danger ? "#FF4B4B" : colors.primary) + "18" }]}>
        <Feather name={icon as any} size={16} color={danger ? "#FF4B4B" : colors.primary} />
      </View>
      <Text style={[styles.rowLabel, { color: danger ? "#FF4B4B" : colors.foreground }]}>{label}</Text>
      <View style={styles.rowRight}>
        {value ? <Text style={[styles.rowValue, { color: colors.mutedForeground }]}>{value}</Text> : null}
        {showArrow && onPress ? <Feather name="chevron-right" size={16} color={colors.mutedForeground} /> : null}
      </View>
    </TouchableOpacity>
  );
}

function SettingSwitch({ icon, label, value, onValueChange }: { icon: string; label: string; value: boolean; onValueChange: (v: boolean) => void }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.row, { borderBottomColor: colors.border }]}>
      <View style={[styles.rowIcon, { backgroundColor: colors.primary + "18" }]}>
        <Feather name={icon as any} size={16} color={colors.primary} />
      </View>
      <Text style={[styles.rowLabel, { color: colors.foreground }]}>{label}</Text>
      <Switch value={value} onValueChange={(v) => { Haptics.selectionAsync(); onValueChange(v); }} trackColor={{ false: colors.border, true: colors.primary }} thumbColor={Platform.OS === "android" ? colors.primaryForeground : undefined} />
    </View>
  );
}

function SectionHeader({ label }: { label: string }) {
  const { colors } = useTheme();
  return <Text style={[styles.sectionHeader, { color: colors.mutedForeground }]}>{label}</Text>;
}

const AUTH_METHOD_META: Record<AuthMethod, { icon: string; label: string }> = {
  email: { icon: "mail", label: "Email & Password" },
  google: { icon: "grid", label: "Google" },
  apple: { icon: "smartphone", label: "Apple" },
  phone: { icon: "phone", label: "Phone Number" },
};

export default function SettingsScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user, updateUser, logout, linkAccount, unlinkAccount } = useAuth();
  const topPad = Platform.OS === "web" ? 67 : insets.top;

  const [editName, setEditName] = useState(false);
  const [nameInput, setNameInput] = useState(user?.displayName ?? "");
  const [showCurrencyPicker, setShowCurrencyPicker] = useState(false);
  const [showLangPicker, setShowLangPicker] = useState(false);

  const handleLogout = () => {
    Alert.alert("Sign Out", "Are you sure you want to sign out?", [
      { text: "Cancel", style: "cancel" },
      { text: "Sign Out", style: "destructive", onPress: async () => { await logout(); router.replace("/auth"); } },
    ]);
  };

  const handleLinkAccount = async (method: AuthMethod) => {
    const identifier = method === "email" ? (user?.email ?? "linked@example.com") : method === "phone" ? "+10000000000" : `${method}_${Date.now()}`;
    try {
      await linkAccount(method, identifier);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      Alert.alert("Linked!", `${AUTH_METHOD_META[method].label} has been linked to your account.`);
    } catch (err: any) {
      Alert.alert("Error", err?.message ?? "Failed to link account");
    }
  };

  const handleUnlink = (method: AuthMethod) => {
    Alert.alert("Unlink Account", `Remove ${AUTH_METHOD_META[method].label} from your account?`, [
      { text: "Cancel", style: "cancel" },
      { text: "Unlink", style: "destructive", onPress: async () => { try { await unlinkAccount(method); } catch (e: any) { Alert.alert("Error", e.message); } } },
    ]);
  };

  const allMethods: AuthMethod[] = ["email", "google", "apple", "phone"];
  const linkedMethods = user?.linkedAccounts.map((a) => a.method) ?? [];

  if (showCurrencyPicker) {
    return (
      <View style={[styles.screen, { backgroundColor: colors.background }]}>
        <View style={[styles.header, { paddingTop: topPad, borderBottomColor: colors.border }]}>
          <TouchableOpacity onPress={() => setShowCurrencyPicker(false)}><Feather name="arrow-left" size={22} color={colors.foreground} /></TouchableOpacity>
          <Text style={[styles.headerTitle, { color: colors.foreground }]}>Currency</Text>
          <View style={{ width: 22 }} />
        </View>
        <ScrollView>
          {CURRENCIES.map((c) => (
            <TouchableOpacity key={c} style={[styles.pickerRow, { borderBottomColor: colors.border }]} onPress={async () => { await updateUser({ currency: c }); setShowCurrencyPicker(false); Haptics.selectionAsync(); }}>
              <Text style={[styles.pickerLabel, { color: colors.foreground }]}>{c}</Text>
              {user?.currency === c && <Feather name="check" size={18} color={colors.primary} />}
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>
    );
  }

  if (showLangPicker) {
    return (
      <View style={[styles.screen, { backgroundColor: colors.background }]}>
        <View style={[styles.header, { paddingTop: topPad, borderBottomColor: colors.border }]}>
          <TouchableOpacity onPress={() => setShowLangPicker(false)}><Feather name="arrow-left" size={22} color={colors.foreground} /></TouchableOpacity>
          <Text style={[styles.headerTitle, { color: colors.foreground }]}>Language</Text>
          <View style={{ width: 22 }} />
        </View>
        <ScrollView>
          {LANGUAGES.map((l) => (
            <TouchableOpacity key={l.code} style={[styles.pickerRow, { borderBottomColor: colors.border }]} onPress={async () => { await updateUser({ language: l.code }); setShowLangPicker(false); Haptics.selectionAsync(); }}>
              <Text style={[styles.pickerLabel, { color: colors.foreground }]}>{l.label}</Text>
              {user?.language === l.code && <Feather name="check" size={18} color={colors.primary} />}
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>
    );
  }

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: topPad, borderBottomColor: colors.border }]}>
        <TouchableOpacity onPress={() => router.back()}><Feather name="arrow-left" size={22} color={colors.foreground} /></TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.foreground }]}>Settings</Text>
        <View style={{ width: 22 }} />
      </View>

      <ScrollView contentContainerStyle={{ paddingBottom: 40 }} showsVerticalScrollIndicator={false}>
        {user ? (
          <>
            <View style={[styles.profileCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <View style={[styles.avatar, { backgroundColor: colors.primary }]}>
                <Text style={styles.avatarText}>{(user.displayName ?? "?")[0].toUpperCase()}</Text>
              </View>
              <View style={{ flex: 1 }}>
                {editName ? (
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                    <TextInput
                      style={[styles.nameInput, { color: colors.foreground, borderColor: colors.primary }]}
                      value={nameInput}
                      onChangeText={setNameInput}
                      autoFocus
                      returnKeyType="done"
                      onSubmitEditing={async () => { await updateUser({ displayName: nameInput }); setEditName(false); }}
                    />
                    <TouchableOpacity onPress={async () => { await updateUser({ displayName: nameInput }); setEditName(false); }}>
                      <Feather name="check" size={18} color={colors.primary} />
                    </TouchableOpacity>
                  </View>
                ) : (
                  <TouchableOpacity onPress={() => setEditName(true)} style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                    <Text style={[styles.profileName, { color: colors.foreground }]}>{user.displayName}</Text>
                    <Feather name="edit-2" size={14} color={colors.mutedForeground} />
                  </TouchableOpacity>
                )}
                <Text style={[styles.profileEmail, { color: colors.mutedForeground }]}>{user.email || user.phone || user.primaryMethod}</Text>
                <Text style={[styles.profileJoined, { color: colors.mutedForeground }]}>Member since {new Date(user.createdAt).toLocaleDateString()}</Text>
              </View>
            </View>

            <SectionHeader label="NOTIFICATIONS" />
            <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <SettingSwitch icon="bell" label="Push Notifications" value={user.notificationsEnabled} onValueChange={(v) => updateUser({ notificationsEnabled: v })} />
              <SettingSwitch icon="trending-up" label="Price Alerts" value={user.priceAlertsEnabled} onValueChange={(v) => updateUser({ priceAlertsEnabled: v })} />
            </View>

            <SectionHeader label="SECURITY" />
            <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <SettingSwitch icon="shield" label="Two-Factor Auth (2FA)" value={user.twoFactorEnabled} onValueChange={(v) => { updateUser({ twoFactorEnabled: v }); if (v) Alert.alert("2FA Enabled", "Two-factor authentication is now active. (Demo)"); }} />
              <SettingRow icon="key" label="Change Password" onPress={() => Alert.alert("Change Password", "A password reset link would be sent to your email.\n\n(Demo mode)")} />
              <SettingRow icon="activity" label="Login History" onPress={() => Alert.alert("Login History", `Last login: ${new Date(user.lastLogin).toLocaleString()}\nPrimary method: ${user.primaryMethod}`)} />
            </View>

            <SectionHeader label="LINKED ACCOUNTS" />
            <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border }]}>
              {allMethods.map((method) => {
                const linked = linkedMethods.includes(method);
                const meta = AUTH_METHOD_META[method];
                return (
                  <View key={method} style={[styles.row, { borderBottomColor: colors.border }]}>
                    <View style={[styles.rowIcon, { backgroundColor: linked ? "#00C087" + "18" : colors.secondary }]}>
                      <Feather name={meta.icon as any} size={16} color={linked ? "#00C087" : colors.mutedForeground} />
                    </View>
                    <Text style={[styles.rowLabel, { color: colors.foreground }]}>{meta.label}</Text>
                    <TouchableOpacity
                      onPress={() => linked ? handleUnlink(method) : handleLinkAccount(method)}
                      style={[styles.linkBtn, { backgroundColor: linked ? "#FF4B4B" + "15" : colors.primary + "15" }]}
                    >
                      <Text style={[styles.linkBtnText, { color: linked ? "#FF4B4B" : colors.primary }]}>{linked ? "Unlink" : "Link"}</Text>
                    </TouchableOpacity>
                  </View>
                );
              })}
            </View>

            <SectionHeader label="PREFERENCES" />
            <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <SettingRow icon="dollar-sign" label="Display Currency" value={user.currency} onPress={() => setShowCurrencyPicker(true)} />
              <SettingRow icon="globe" label="Language" value={LANGUAGES.find((l) => l.code === user.language)?.label ?? user.language} onPress={() => setShowLangPicker(true)} />
            </View>

            <SectionHeader label="SUPPORT & LEGAL" />
            <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <SettingRow icon="message-circle" label="Contact Support" onPress={() => router.push("/support")} />
              <SettingRow icon="file-text" label="Terms & Conditions" onPress={() => router.push("/terms")} />
              <SettingRow icon="shield" label="Privacy Policy" onPress={() => router.push("/terms")} />
              <SettingRow icon="info" label="App Version" value="1.0.0" showArrow={false} />
            </View>

            <View style={{ padding: 16 }}>
              <TouchableOpacity style={[styles.logoutBtn, { backgroundColor: "#FF4B4B" + "15", borderColor: "#FF4B4B" + "30" }]} onPress={handleLogout} activeOpacity={0.85}>
                <Feather name="log-out" size={18} color="#FF4B4B" />
                <Text style={[styles.logoutText]}>Sign Out</Text>
              </TouchableOpacity>
            </View>
          </>
        ) : (
          <View style={styles.guestContainer}>
            <Feather name="user" size={48} color={colors.mutedForeground} />
            <Text style={[styles.guestTitle, { color: colors.foreground }]}>Not Signed In</Text>
            <Text style={[styles.guestSub, { color: colors.mutedForeground }]}>Sign in to access settings, security, and linked accounts.</Text>
            <TouchableOpacity style={[styles.signInBtn, { backgroundColor: colors.primary }]} onPress={() => router.push("/auth")} activeOpacity={0.85}>
              <Text style={[styles.signInBtnText, { color: colors.primaryForeground }]}>Sign In</Text>
            </TouchableOpacity>
            <SectionHeader label="GENERAL" />
            <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <SettingRow icon="message-circle" label="Contact Support" onPress={() => router.push("/support")} />
              <SettingRow icon="file-text" label="Terms & Conditions" onPress={() => router.push("/terms")} />
            </View>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 20, paddingBottom: 12, borderBottomWidth: StyleSheet.hairlineWidth },
  headerTitle: { fontSize: 18, fontFamily: "Inter_700Bold" },
  profileCard: { margin: 16, flexDirection: "row", alignItems: "center", gap: 14, padding: 16, borderRadius: 16, borderWidth: 1 },
  avatar: { width: 56, height: 56, borderRadius: 28, alignItems: "center", justifyContent: "center" },
  avatarText: { fontSize: 22, fontFamily: "Inter_700Bold", color: "#fff" },
  profileName: { fontSize: 17, fontFamily: "Inter_700Bold" },
  profileEmail: { fontSize: 13, fontFamily: "Inter_400Regular", marginTop: 2 },
  profileJoined: { fontSize: 11, fontFamily: "Inter_400Regular", marginTop: 1 },
  nameInput: { flex: 1, fontSize: 16, fontFamily: "Inter_600SemiBold", borderBottomWidth: 1, paddingVertical: 2 },
  sectionHeader: { fontSize: 11, fontFamily: "Inter_600SemiBold", letterSpacing: 0.8, paddingHorizontal: 20, paddingTop: 20, paddingBottom: 6 },
  section: { marginHorizontal: 16, borderRadius: 16, borderWidth: 1, overflow: "hidden" },
  row: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth },
  rowIcon: { width: 34, height: 34, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  rowLabel: { flex: 1, fontSize: 14, fontFamily: "Inter_500Medium" },
  rowRight: { flexDirection: "row", alignItems: "center", gap: 6 },
  rowValue: { fontSize: 13, fontFamily: "Inter_400Regular" },
  linkBtn: { paddingHorizontal: 12, paddingVertical: 5, borderRadius: 8 },
  linkBtnText: { fontSize: 12, fontFamily: "Inter_600SemiBold" },
  logoutBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10, paddingVertical: 14, borderRadius: 14, borderWidth: 1 },
  logoutText: { fontSize: 15, fontFamily: "Inter_600SemiBold", color: "#FF4B4B" },
  guestContainer: { padding: 20, alignItems: "center", gap: 10 },
  guestTitle: { fontSize: 20, fontFamily: "Inter_700Bold" },
  guestSub: { fontSize: 13, fontFamily: "Inter_400Regular", textAlign: "center" },
  signInBtn: { paddingHorizontal: 40, paddingVertical: 14, borderRadius: 14, marginTop: 8 },
  signInBtnText: { fontSize: 15, fontFamily: "Inter_700Bold" },
  pickerRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 20, paddingVertical: 16, borderBottomWidth: StyleSheet.hairlineWidth },
  pickerLabel: { fontSize: 15, fontFamily: "Inter_500Medium" },
});
