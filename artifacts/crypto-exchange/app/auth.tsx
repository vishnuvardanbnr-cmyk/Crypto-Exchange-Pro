import { Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import * as Haptics from "expo-haptics";
import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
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
import { useAuth, AuthMethod } from "@/context/AuthContext";

type Mode = "welcome" | "login" | "register" | "phone_otp" | "forgot";

export default function AuthScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { login, register, checkEmailExists, isLoggedIn } = useAuth();

  const [mode, setMode] = useState<Mode>("welcome");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState("");
  const [sentOtp] = useState("123456");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [isLogin, setIsLogin] = useState(true);

  if (isLoggedIn) {
    router.replace("/(tabs)");
    return null;
  }

  const handleEmailAuth = async () => {
    setLoading(true);
    try {
      if (isLogin) {
        await login("email", { email, password });
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        router.replace("/(tabs)");
      } else {
        if (password !== confirmPassword) throw new Error("Passwords do not match");
        if (!displayName.trim()) throw new Error("Please enter your name");
        await register("email", { email, password, displayName });
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        router.replace("/(tabs)");
      }
    } catch (err: any) {
      Alert.alert("Error", err?.message ?? "Authentication failed");
    } finally {
      setLoading(false);
    }
  };

  const handleSocialAuth = async (method: "google" | "apple") => {
    setLoading(true);
    try {
      const fakeToken = `${method}_${Date.now()}`;
      if (isLogin) {
        try {
          await login(method, { [method === "google" ? "googleToken" : "appleToken"]: fakeToken });
        } catch {
          await register(method, {
            displayName: method === "google" ? "Google User" : "Apple User",
            email: `user_${Date.now()}@${method}.com`,
            [method === "google" ? "googleToken" : "appleToken"]: fakeToken,
          });
        }
      } else {
        await register(method, {
          displayName: method === "google" ? "Google User" : "Apple User",
          email: `user_${Date.now()}@${method}.com`,
          [method === "google" ? "googleToken" : "appleToken"]: fakeToken,
        });
      }
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.replace("/(tabs)");
    } catch (err: any) {
      Alert.alert("Error", err?.message ?? "Authentication failed");
    } finally {
      setLoading(false);
    }
  };

  const handlePhoneSend = () => {
    if (!phone || phone.length < 7) { Alert.alert("Invalid phone number"); return; }
    Alert.alert("OTP Sent", `A 6-digit code has been sent to ${phone}.\n\nDemo code: ${sentOtp}`);
    setMode("phone_otp");
  };

  const handleOtpVerify = async () => {
    if (otp !== sentOtp) { Alert.alert("Invalid OTP", "The code you entered is incorrect."); return; }
    setLoading(true);
    try {
      if (isLogin) {
        try {
          await login("phone", { phone });
        } catch {
          await register("phone", { phone, displayName: `+${phone.replace(/\D/g, "")}` });
        }
      } else {
        await register("phone", { phone, displayName: `User_${phone.slice(-4)}` });
      }
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.replace("/(tabs)");
    } catch (err: any) {
      Alert.alert("Error", err?.message ?? "Verification failed");
    } finally {
      setLoading(false);
    }
  };

  const bg = colors.background;
  const inp = [styles.input, { color: colors.foreground, backgroundColor: colors.secondary, borderColor: colors.border }];
  const lbl = [styles.label, { color: colors.mutedForeground }];

  if (mode === "phone_otp") {
    return (
      <View style={[styles.screen, { backgroundColor: bg, paddingTop: insets.top + 20, paddingBottom: insets.bottom + 20 }]}>
        <TouchableOpacity onPress={() => setMode("welcome")} style={styles.back}>
          <Feather name="arrow-left" size={22} color={colors.foreground} />
        </TouchableOpacity>
        <View style={styles.center}>
          <View style={[styles.iconCircle, { backgroundColor: colors.primary + "20" }]}>
            <Feather name="smartphone" size={32} color={colors.primary} />
          </View>
          <Text style={[styles.heading, { color: colors.foreground }]}>Enter OTP</Text>
          <Text style={[styles.sub, { color: colors.mutedForeground }]}>6-digit code sent to {phone}</Text>
          <TextInput style={[inp, styles.otpInput]} value={otp} onChangeText={setOtp} keyboardType="number-pad" maxLength={6} placeholder="000000" placeholderTextColor={colors.mutedForeground} textAlign="center" />
          <TouchableOpacity style={[styles.primaryBtn, { backgroundColor: colors.primary }]} onPress={handleOtpVerify} disabled={loading} activeOpacity={0.85}>
            {loading ? <ActivityIndicator color={colors.primaryForeground} /> : <Text style={[styles.primaryBtnText, { color: colors.primaryForeground }]}>Verify</Text>}
          </TouchableOpacity>
          <TouchableOpacity onPress={() => Alert.alert("Resend", `Demo OTP: ${sentOtp}`)}>
            <Text style={[styles.linkText, { color: colors.primary }]}>Resend code</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  if (mode === "forgot") {
    return (
      <View style={[styles.screen, { backgroundColor: bg, paddingTop: insets.top + 20, paddingBottom: insets.bottom + 20 }]}>
        <TouchableOpacity onPress={() => setMode("login")} style={styles.back}>
          <Feather name="arrow-left" size={22} color={colors.foreground} />
        </TouchableOpacity>
        <View style={styles.center}>
          <View style={[styles.iconCircle, { backgroundColor: colors.primary + "20" }]}>
            <Feather name="mail" size={32} color={colors.primary} />
          </View>
          <Text style={[styles.heading, { color: colors.foreground }]}>Reset Password</Text>
          <Text style={[styles.sub, { color: colors.mutedForeground }]}>We'll send a reset link to your email.</Text>
          <TextInput style={inp} value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" placeholder="Email address" placeholderTextColor={colors.mutedForeground} />
          <TouchableOpacity style={[styles.primaryBtn, { backgroundColor: colors.primary }]} onPress={() => { Alert.alert("Link Sent", `Password reset link sent to ${email}\n\n(Demo — no actual email sent)`); setMode("login"); }} activeOpacity={0.85}>
            <Text style={[styles.primaryBtnText, { color: colors.primaryForeground }]}>Send Reset Link</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView style={[styles.screen, { backgroundColor: bg }]} contentContainerStyle={{ paddingTop: insets.top + 16, paddingBottom: insets.bottom + 32, paddingHorizontal: 24 }} keyboardShouldPersistTaps="handled">
        <View style={styles.logoRow}>
          <View style={[styles.logoCircle, { backgroundColor: colors.primary }]}>
            <Text style={styles.logoText}>CX</Text>
          </View>
          <View>
            <Text style={[styles.logoTitle, { color: colors.foreground }]}>CryptoX</Text>
            <Text style={[styles.logoSub, { color: colors.mutedForeground }]}>Professional Exchange</Text>
          </View>
        </View>

        <View style={[styles.toggleRow, { backgroundColor: colors.secondary }]}>
          <TouchableOpacity style={[styles.toggleBtn, { backgroundColor: isLogin ? colors.card : "transparent" }]} onPress={() => setIsLogin(true)} activeOpacity={0.85}>
            <Text style={[styles.toggleText, { color: isLogin ? colors.foreground : colors.mutedForeground }]}>Sign In</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.toggleBtn, { backgroundColor: !isLogin ? colors.card : "transparent" }]} onPress={() => setIsLogin(false)} activeOpacity={0.85}>
            <Text style={[styles.toggleText, { color: !isLogin ? colors.foreground : colors.mutedForeground }]}>Register</Text>
          </TouchableOpacity>
        </View>

        <View style={{ gap: 12, marginTop: 8 }}>
          {!isLogin && (
            <>
              <Text style={lbl}>Full Name</Text>
              <TextInput style={inp} value={displayName} onChangeText={setDisplayName} placeholder="Your full name" placeholderTextColor={colors.mutedForeground} autoCapitalize="words" />
            </>
          )}
          <Text style={lbl}>Email Address</Text>
          <TextInput style={inp} value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" placeholder="you@example.com" placeholderTextColor={colors.mutedForeground} />
          <Text style={lbl}>Password</Text>
          <View style={[inp, { flexDirection: "row", alignItems: "center" }]}>
            <TextInput style={{ flex: 1, fontSize: 15, fontFamily: "Inter_400Regular", color: colors.foreground }} value={password} onChangeText={setPassword} secureTextEntry={!showPassword} placeholder={isLogin ? "Your password" : "Min. 6 characters"} placeholderTextColor={colors.mutedForeground} />
            <TouchableOpacity onPress={() => setShowPassword(!showPassword)}>
              <Feather name={showPassword ? "eye-off" : "eye"} size={18} color={colors.mutedForeground} />
            </TouchableOpacity>
          </View>
          {!isLogin && (
            <>
              <Text style={lbl}>Confirm Password</Text>
              <TextInput style={inp} value={confirmPassword} onChangeText={setConfirmPassword} secureTextEntry={!showPassword} placeholder="Re-enter password" placeholderTextColor={colors.mutedForeground} />
            </>
          )}
          {isLogin && (
            <TouchableOpacity onPress={() => setMode("forgot")}>
              <Text style={[styles.linkText, { color: colors.primary, textAlign: "right" }]}>Forgot password?</Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity style={[styles.primaryBtn, { backgroundColor: colors.primary }]} onPress={handleEmailAuth} disabled={loading} activeOpacity={0.85}>
            {loading ? <ActivityIndicator color={colors.primaryForeground} /> : <Text style={[styles.primaryBtnText, { color: colors.primaryForeground }]}>{isLogin ? "Sign In" : "Create Account"}</Text>}
          </TouchableOpacity>
        </View>

        <View style={styles.dividerRow}>
          <View style={[styles.divider, { backgroundColor: colors.border }]} />
          <Text style={[styles.dividerText, { color: colors.mutedForeground }]}>or continue with</Text>
          <View style={[styles.divider, { backgroundColor: colors.border }]} />
        </View>

        <View style={{ gap: 10 }}>
          <TouchableOpacity style={[styles.socialBtn, { backgroundColor: colors.card, borderColor: colors.border }]} onPress={() => handleSocialAuth("google")} activeOpacity={0.85}>
            <Text style={styles.googleG}>G</Text>
            <Text style={[styles.socialBtnText, { color: colors.foreground }]}>Continue with Google</Text>
          </TouchableOpacity>
          {Platform.OS === "ios" && (
            <TouchableOpacity style={[styles.socialBtn, { backgroundColor: colors.card, borderColor: colors.border }]} onPress={() => handleSocialAuth("apple")} activeOpacity={0.85}>
              <Feather name="smartphone" size={20} color={colors.foreground} />
              <Text style={[styles.socialBtnText, { color: colors.foreground }]}>Continue with Apple</Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity style={[styles.socialBtn, { backgroundColor: colors.card, borderColor: colors.border }]} onPress={() => { setMode("phone_otp"); handlePhoneSend(); }} activeOpacity={0.85}>
            <Feather name="phone" size={20} color={colors.primary} />
            <TextInput
              style={{ flex: 1, fontSize: 14, fontFamily: "Inter_400Regular", color: colors.foreground }}
              value={phone}
              onChangeText={setPhone}
              placeholder="Phone number"
              placeholderTextColor={colors.mutedForeground}
              keyboardType="phone-pad"
              onSubmitEditing={handlePhoneSend}
            />
            <TouchableOpacity onPress={handlePhoneSend} style={[styles.sendOtpBtn, { backgroundColor: colors.primary }]}>
              <Text style={[{ fontSize: 11, fontFamily: "Inter_600SemiBold", color: colors.primaryForeground }]}>Send OTP</Text>
            </TouchableOpacity>
          </TouchableOpacity>
        </View>

        <Text style={[styles.termsNote, { color: colors.mutedForeground }]}>
          By {isLogin ? "signing in" : "creating an account"}, you agree to our{" "}
          <Text style={{ color: colors.primary }} onPress={() => router.push("/terms")}>Terms & Conditions</Text>
          {" "}and{" "}
          <Text style={{ color: colors.primary }} onPress={() => router.push("/terms")}>Privacy Policy</Text>.
        </Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  back: { padding: 8, marginLeft: 16 },
  center: { flex: 1, padding: 24, gap: 16, alignItems: "center" },
  logoRow: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 28 },
  logoCircle: { width: 48, height: 48, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  logoText: { fontSize: 18, fontFamily: "Inter_700Bold", color: "#fff" },
  logoTitle: { fontSize: 22, fontFamily: "Inter_700Bold" },
  logoSub: { fontSize: 12, fontFamily: "Inter_400Regular" },
  toggleRow: { flexDirection: "row", borderRadius: 12, padding: 4, marginBottom: 16 },
  toggleBtn: { flex: 1, paddingVertical: 10, borderRadius: 10, alignItems: "center" },
  toggleText: { fontSize: 14, fontFamily: "Inter_600SemiBold" },
  label: { fontSize: 12, fontFamily: "Inter_500Medium" },
  input: { fontSize: 15, fontFamily: "Inter_400Regular", padding: 14, borderRadius: 12, borderWidth: StyleSheet.hairlineWidth },
  otpInput: { fontSize: 28, fontFamily: "Inter_700Bold", letterSpacing: 12, width: 200 },
  primaryBtn: { height: 52, borderRadius: 14, alignItems: "center", justifyContent: "center", marginTop: 4 },
  primaryBtnText: { fontSize: 16, fontFamily: "Inter_700Bold" },
  linkText: { fontSize: 13, fontFamily: "Inter_500Medium" },
  dividerRow: { flexDirection: "row", alignItems: "center", gap: 12, marginVertical: 20 },
  divider: { flex: 1, height: StyleSheet.hairlineWidth },
  dividerText: { fontSize: 12, fontFamily: "Inter_400Regular" },
  socialBtn: { flexDirection: "row", alignItems: "center", gap: 10, padding: 14, borderRadius: 12, borderWidth: StyleSheet.hairlineWidth },
  socialBtnText: { flex: 1, fontSize: 14, fontFamily: "Inter_500Medium" },
  googleG: { width: 20, fontSize: 16, fontFamily: "Inter_700Bold", color: "#4285F4", textAlign: "center" },
  sendOtpBtn: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 },
  iconCircle: { width: 80, height: 80, borderRadius: 40, alignItems: "center", justifyContent: "center", marginBottom: 8 },
  heading: { fontSize: 24, fontFamily: "Inter_700Bold", textAlign: "center" },
  sub: { fontSize: 14, fontFamily: "Inter_400Regular", textAlign: "center", marginBottom: 8 },
  termsNote: { fontSize: 11, fontFamily: "Inter_400Regular", textAlign: "center", marginTop: 20, lineHeight: 18 },
});
