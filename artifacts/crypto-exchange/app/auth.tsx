import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useRouter } from "expo-router";
import React, { useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Animated,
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

type Step = "main" | "phone_entry" | "phone_otp" | "forgot";

const DEMO_OTP = "123456";

function InputField({
  icon,
  placeholder,
  value,
  onChangeText,
  secureTextEntry,
  keyboardType,
  autoCapitalize,
  maxLength,
  rightElement,
  autoFocus,
}: {
  icon: string;
  placeholder: string;
  value: string;
  onChangeText: (t: string) => void;
  secureTextEntry?: boolean;
  keyboardType?: any;
  autoCapitalize?: any;
  maxLength?: number;
  rightElement?: React.ReactNode;
  autoFocus?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <View style={[styles.inputWrap, { backgroundColor: colors.secondary, borderColor: colors.border }]}>
      <Feather name={icon as any} size={17} color={colors.mutedForeground} style={{ marginRight: 10 }} />
      <TextInput
        style={[styles.inputText, { color: colors.foreground, flex: 1 }]}
        placeholder={placeholder}
        placeholderTextColor={colors.mutedForeground}
        value={value}
        onChangeText={onChangeText}
        secureTextEntry={secureTextEntry}
        keyboardType={keyboardType ?? "default"}
        autoCapitalize={autoCapitalize ?? "sentences"}
        maxLength={maxLength}
        autoFocus={autoFocus}
        autoCorrect={false}
      />
      {rightElement}
    </View>
  );
}

export default function AuthScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { login, register, isLoggedIn } = useAuth();

  const [isLogin, setIsLogin] = useState(true);
  const [step, setStep] = useState<Step>("main");
  const [loading, setLoading] = useState(false);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPw, setConfirmPw] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState("");
  const [forgotEmail, setForgotEmail] = useState("");

  const slideAnim = useRef(new Animated.Value(isLogin ? 0 : 1)).current;

  if (isLoggedIn) {
    router.replace("/(tabs)");
    return null;
  }

  const switchTab = (toLogin: boolean) => {
    setIsLogin(toLogin);
    Animated.spring(slideAnim, { toValue: toLogin ? 0 : 1, useNativeDriver: false, tension: 200, friction: 20 }).start();
    Haptics.selectionAsync();
  };

  const handleEmailAuth = async () => {
    if (!email.trim()) { Alert.alert("Required", "Please enter your email address."); return; }
    if (!password) { Alert.alert("Required", "Please enter your password."); return; }
    if (!isLogin && !name.trim()) { Alert.alert("Required", "Please enter your full name."); return; }
    if (!isLogin && password !== confirmPw) { Alert.alert("Passwords don't match", "Please make sure both passwords are identical."); return; }
    if (!isLogin && password.length < 6) { Alert.alert("Weak password", "Password must be at least 6 characters."); return; }

    setLoading(true);
    try {
      if (isLogin) {
        await login("email", { email: email.trim(), password });
      } else {
        await register("email", { email: email.trim(), password, displayName: name.trim() });
      }
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.replace("/(tabs)");
    } catch (err: any) {
      Alert.alert("Authentication Failed", err?.message ?? "Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleGoogle = async () => {
    setLoading(true);
    try {
      const token = `google_${Date.now()}`;
      if (isLogin) {
        try { await login("google", { googleToken: token }); }
        catch { await register("google", { displayName: "Google User", email: `guser_${Date.now()}@gmail.com`, googleToken: token }); }
      } else {
        await register("google", { displayName: "Google User", email: `guser_${Date.now()}@gmail.com`, googleToken: token });
      }
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.replace("/(tabs)");
    } catch (err: any) {
      Alert.alert("Google Auth Failed", err?.message ?? "Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleApple = async () => {
    setLoading(true);
    try {
      const token = `apple_${Date.now()}`;
      if (isLogin) {
        try { await login("apple", { appleToken: token }); }
        catch { await register("apple", { displayName: "Apple User", email: `auser_${Date.now()}@icloud.com`, appleToken: token }); }
      } else {
        await register("apple", { displayName: "Apple User", email: `auser_${Date.now()}@icloud.com`, appleToken: token });
      }
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.replace("/(tabs)");
    } catch (err: any) {
      Alert.alert("Apple Auth Failed", err?.message ?? "Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handlePhoneSend = () => {
    const digits = phone.replace(/\D/g, "");
    if (digits.length < 7) { Alert.alert("Invalid Number", "Please enter a valid phone number."); return; }
    Alert.alert("Code Sent", `A verification code has been sent to ${phone}.\n\n🔑 Demo code: ${DEMO_OTP}`, [{ text: "OK", onPress: () => setStep("phone_otp") }]);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  };

  const handleOtpVerify = async () => {
    if (otp.length < 6) { Alert.alert("Invalid Code", "Please enter the 6-digit code."); return; }
    if (otp !== DEMO_OTP) { Alert.alert("Wrong Code", "The code you entered is incorrect. Try: " + DEMO_OTP); return; }
    setLoading(true);
    try {
      if (isLogin) {
        try { await login("phone", { phone }); }
        catch { await register("phone", { phone, displayName: `User_${phone.slice(-4)}` }); }
      } else {
        await register("phone", { phone, displayName: `User_${phone.slice(-4)}` });
      }
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.replace("/(tabs)");
    } catch (err: any) {
      Alert.alert("Verification Failed", err?.message ?? "Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleForgotSubmit = () => {
    if (!forgotEmail.trim()) { Alert.alert("Required", "Please enter your email."); return; }
    Alert.alert("Reset Link Sent", `A password reset link has been sent to ${forgotEmail}.\n\n(Demo — no actual email sent)`, [{ text: "Back to Sign In", onPress: () => setStep("main") }]);
  };

  const primary = colors.primary;
  const topPad = Platform.OS === "web" ? 20 : insets.top + 8;
  const botPad = insets.bottom + 24;

  if (step === "phone_entry") {
    return (
      <KeyboardAvoidingView style={[styles.screen, { backgroundColor: colors.background }]} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <View style={{ paddingTop: topPad, paddingHorizontal: 24, paddingBottom: botPad, flex: 1 }}>
          <TouchableOpacity onPress={() => setStep("main")} style={styles.backBtn}>
            <Feather name="arrow-left" size={22} color={colors.foreground} />
          </TouchableOpacity>
          <View style={styles.stepIcon}>
            <View style={[styles.bigIconCircle, { backgroundColor: primary + "15" }]}>
              <Feather name="smartphone" size={36} color={primary} />
            </View>
          </View>
          <Text style={[styles.stepTitle, { color: colors.foreground }]}>Phone Number</Text>
          <Text style={[styles.stepSub, { color: colors.mutedForeground }]}>
            We'll send a 6-digit verification code to your number.
          </Text>
          <View style={{ marginTop: 28, gap: 14 }}>
            <InputField icon="phone" placeholder="+1 (555) 000-0000" value={phone} onChangeText={setPhone} keyboardType="phone-pad" autoCapitalize="none" autoFocus />
            <TouchableOpacity style={[styles.primaryBtn, { backgroundColor: primary }]} onPress={handlePhoneSend} activeOpacity={0.85}>
              <Text style={[styles.primaryBtnText, { color: colors.primaryForeground }]}>Send Code</Text>
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    );
  }

  if (step === "phone_otp") {
    return (
      <KeyboardAvoidingView style={[styles.screen, { backgroundColor: colors.background }]} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <View style={{ paddingTop: topPad, paddingHorizontal: 24, paddingBottom: botPad, flex: 1 }}>
          <TouchableOpacity onPress={() => setStep("phone_entry")} style={styles.backBtn}>
            <Feather name="arrow-left" size={22} color={colors.foreground} />
          </TouchableOpacity>
          <View style={styles.stepIcon}>
            <View style={[styles.bigIconCircle, { backgroundColor: "#00C087" + "15" }]}>
              <Feather name="message-square" size={36} color="#00C087" />
            </View>
          </View>
          <Text style={[styles.stepTitle, { color: colors.foreground }]}>Enter Code</Text>
          <Text style={[styles.stepSub, { color: colors.mutedForeground }]}>
            Enter the 6-digit code sent to{"\n"}<Text style={{ color: colors.foreground, fontFamily: "Inter_600SemiBold" }}>{phone}</Text>
          </Text>
          <View style={[styles.otpContainer, { backgroundColor: colors.secondary, borderColor: colors.border }]}>
            <TextInput
              style={[styles.otpInput, { color: colors.foreground }]}
              value={otp}
              onChangeText={setOtp}
              keyboardType="number-pad"
              maxLength={6}
              placeholder="• • • • • •"
              placeholderTextColor={colors.mutedForeground}
              textAlign="center"
              autoFocus
            />
          </View>
          <TouchableOpacity style={[styles.primaryBtn, { backgroundColor: primary, marginTop: 24 }]} onPress={handleOtpVerify} disabled={loading} activeOpacity={0.85}>
            {loading ? <ActivityIndicator color={colors.primaryForeground} /> : <Text style={[styles.primaryBtnText, { color: colors.primaryForeground }]}>Verify & Continue</Text>}
          </TouchableOpacity>
          <TouchableOpacity style={{ alignItems: "center", marginTop: 18 }} onPress={() => { Alert.alert("Code Resent", `Demo OTP: ${DEMO_OTP}`); }}>
            <Text style={[styles.linkText, { color: primary }]}>Resend code</Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    );
  }

  if (step === "forgot") {
    return (
      <KeyboardAvoidingView style={[styles.screen, { backgroundColor: colors.background }]} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <View style={{ paddingTop: topPad, paddingHorizontal: 24, paddingBottom: botPad, flex: 1 }}>
          <TouchableOpacity onPress={() => setStep("main")} style={styles.backBtn}>
            <Feather name="arrow-left" size={22} color={colors.foreground} />
          </TouchableOpacity>
          <View style={styles.stepIcon}>
            <View style={[styles.bigIconCircle, { backgroundColor: "#628EEA" + "15" }]}>
              <Feather name="lock" size={36} color="#628EEA" />
            </View>
          </View>
          <Text style={[styles.stepTitle, { color: colors.foreground }]}>Reset Password</Text>
          <Text style={[styles.stepSub, { color: colors.mutedForeground }]}>
            Enter the email address associated with your account and we'll send a reset link.
          </Text>
          <View style={{ marginTop: 28, gap: 14 }}>
            <InputField icon="mail" placeholder="Email address" value={forgotEmail} onChangeText={setForgotEmail} keyboardType="email-address" autoCapitalize="none" autoFocus />
            <TouchableOpacity style={[styles.primaryBtn, { backgroundColor: primary }]} onPress={handleForgotSubmit} activeOpacity={0.85}>
              <Text style={[styles.primaryBtnText, { color: colors.primaryForeground }]}>Send Reset Link</Text>
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    );
  }

  const tabX = slideAnim.interpolate({ inputRange: [0, 1], outputRange: ["0%", "50%"] });

  return (
    <KeyboardAvoidingView style={[styles.screen, { backgroundColor: colors.background }]} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView
        contentContainerStyle={{ paddingTop: topPad, paddingBottom: botPad, paddingHorizontal: 24 }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.brandRow}>
          <View style={[styles.brandLogo, { backgroundColor: primary }]}>
            <Text style={styles.brandLogoText}>CX</Text>
          </View>
          <View>
            <Text style={[styles.brandName, { color: colors.foreground }]}>CryptoX</Text>
            <Text style={[styles.brandTagline, { color: colors.mutedForeground }]}>Professional Exchange</Text>
          </View>
        </View>

        <Text style={[styles.pageTitle, { color: colors.foreground }]}>
          {isLogin ? "Welcome back" : "Create account"}
        </Text>
        <Text style={[styles.pageSub, { color: colors.mutedForeground }]}>
          {isLogin ? "Sign in to continue trading" : "Join millions of traders worldwide"}
        </Text>

        <View style={[styles.tabContainer, { backgroundColor: colors.secondary }]}>
          <Animated.View style={[styles.tabIndicator, { backgroundColor: colors.card, left: tabX }]} />
          <TouchableOpacity style={styles.tabBtn} onPress={() => switchTab(true)} activeOpacity={0.8}>
            <Text style={[styles.tabText, { color: isLogin ? colors.foreground : colors.mutedForeground }]}>Sign In</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.tabBtn} onPress={() => switchTab(false)} activeOpacity={0.8}>
            <Text style={[styles.tabText, { color: !isLogin ? colors.foreground : colors.mutedForeground }]}>Register</Text>
          </TouchableOpacity>
        </View>

        <View style={{ gap: 14, marginTop: 8 }}>
          {!isLogin && (
            <View style={{ gap: 6 }}>
              <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>Full Name</Text>
              <InputField icon="user" placeholder="Your full name" value={name} onChangeText={setName} autoCapitalize="words" />
            </View>
          )}

          <View style={{ gap: 6 }}>
            <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>Email Address</Text>
            <InputField icon="mail" placeholder="you@example.com" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" />
          </View>

          <View style={{ gap: 6 }}>
            <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>Password</Text>
            <InputField
              icon="lock"
              placeholder={isLogin ? "Enter your password" : "Minimum 6 characters"}
              value={password}
              onChangeText={setPassword}
              secureTextEntry={!showPw}
              autoCapitalize="none"
              rightElement={
                <TouchableOpacity onPress={() => setShowPw(!showPw)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                  <Feather name={showPw ? "eye-off" : "eye"} size={17} color={colors.mutedForeground} />
                </TouchableOpacity>
              }
            />
          </View>

          {!isLogin && (
            <View style={{ gap: 6 }}>
              <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>Confirm Password</Text>
              <InputField
                icon="lock"
                placeholder="Re-enter your password"
                value={confirmPw}
                onChangeText={setConfirmPw}
                secureTextEntry={!showPw}
                autoCapitalize="none"
              />
            </View>
          )}

          {isLogin && (
            <TouchableOpacity onPress={() => setStep("forgot")} style={{ alignSelf: "flex-end" }}>
              <Text style={[styles.linkText, { color: primary }]}>Forgot password?</Text>
            </TouchableOpacity>
          )}

          <TouchableOpacity style={[styles.primaryBtn, { backgroundColor: primary, marginTop: 4 }]} onPress={handleEmailAuth} disabled={loading} activeOpacity={0.85}>
            {loading ? (
              <ActivityIndicator color={colors.primaryForeground} />
            ) : (
              <Text style={[styles.primaryBtnText, { color: colors.primaryForeground }]}>
                {isLogin ? "Sign In" : "Create Account"}
              </Text>
            )}
          </TouchableOpacity>
        </View>

        <View style={styles.orRow}>
          <View style={[styles.orLine, { backgroundColor: colors.border }]} />
          <Text style={[styles.orText, { color: colors.mutedForeground }]}>or continue with</Text>
          <View style={[styles.orLine, { backgroundColor: colors.border }]} />
        </View>

        <View style={{ gap: 10 }}>
          <TouchableOpacity style={[styles.socialBtn, { backgroundColor: colors.card, borderColor: colors.border }]} onPress={handleGoogle} activeOpacity={0.85}>
            <View style={styles.googleIcon}>
              <Text style={styles.googleG}>G</Text>
            </View>
            <Text style={[styles.socialBtnText, { color: colors.foreground }]}>Continue with Google</Text>
            <Feather name="chevron-right" size={16} color={colors.mutedForeground} />
          </TouchableOpacity>

          {Platform.OS === "ios" && (
            <TouchableOpacity style={[styles.socialBtn, { backgroundColor: colors.card, borderColor: colors.border }]} onPress={handleApple} activeOpacity={0.85}>
              <View style={[styles.socialIconBox, { backgroundColor: colors.foreground }]}>
                <Text style={[styles.appleA, { color: colors.background }]}></Text>
              </View>
              <Text style={[styles.socialBtnText, { color: colors.foreground }]}>Continue with Apple</Text>
              <Feather name="chevron-right" size={16} color={colors.mutedForeground} />
            </TouchableOpacity>
          )}

          <TouchableOpacity style={[styles.socialBtn, { backgroundColor: colors.card, borderColor: colors.border }]} onPress={() => setStep("phone_entry")} activeOpacity={0.85}>
            <View style={[styles.socialIconBox, { backgroundColor: primary + "15" }]}>
              <Feather name="phone" size={16} color={primary} />
            </View>
            <Text style={[styles.socialBtnText, { color: colors.foreground }]}>Continue with Phone</Text>
            <Feather name="chevron-right" size={16} color={colors.mutedForeground} />
          </TouchableOpacity>
        </View>

        <Text style={[styles.termsText, { color: colors.mutedForeground }]}>
          By {isLogin ? "signing in" : "registering"} you agree to our{" "}
          <Text style={{ color: primary }} onPress={() => router.push("/terms")}>Terms & Conditions</Text>
          {" "}and{" "}
          <Text style={{ color: primary }} onPress={() => router.push("/terms")}>Privacy Policy</Text>.
        </Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  backBtn: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", marginBottom: 8 },
  brandRow: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 28 },
  brandLogo: { width: 46, height: 46, borderRadius: 13, alignItems: "center", justifyContent: "center" },
  brandLogoText: { fontSize: 17, fontFamily: "Inter_700Bold", color: "#fff" },
  brandName: { fontSize: 20, fontFamily: "Inter_700Bold" },
  brandTagline: { fontSize: 12, fontFamily: "Inter_400Regular" },
  pageTitle: { fontSize: 28, fontFamily: "Inter_700Bold", marginBottom: 4 },
  pageSub: { fontSize: 14, fontFamily: "Inter_400Regular", marginBottom: 28 },
  tabContainer: { flexDirection: "row", borderRadius: 14, padding: 4, position: "relative", marginBottom: 24 },
  tabIndicator: { position: "absolute", top: 4, bottom: 4, width: "50%", borderRadius: 11, shadowColor: "#000", shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.08, shadowRadius: 4, elevation: 2 },
  tabBtn: { flex: 1, paddingVertical: 11, alignItems: "center", zIndex: 1 },
  tabText: { fontSize: 14, fontFamily: "Inter_600SemiBold" },
  fieldLabel: { fontSize: 12, fontFamily: "Inter_500Medium", marginLeft: 2 },
  inputWrap: { flexDirection: "row", alignItems: "center", paddingHorizontal: 14, paddingVertical: 14, borderRadius: 13, borderWidth: StyleSheet.hairlineWidth },
  inputText: { fontSize: 15, fontFamily: "Inter_400Regular" },
  primaryBtn: { height: 54, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  primaryBtnText: { fontSize: 16, fontFamily: "Inter_700Bold" },
  linkText: { fontSize: 13, fontFamily: "Inter_500Medium" },
  orRow: { flexDirection: "row", alignItems: "center", gap: 12, marginVertical: 22 },
  orLine: { flex: 1, height: StyleSheet.hairlineWidth },
  orText: { fontSize: 12, fontFamily: "Inter_400Regular" },
  socialBtn: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 14, borderRadius: 14, borderWidth: StyleSheet.hairlineWidth },
  googleIcon: { width: 30, height: 30, borderRadius: 15, backgroundColor: "#fff", alignItems: "center", justifyContent: "center", shadowColor: "#000", shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.1, shadowRadius: 2, elevation: 1 },
  googleG: { fontSize: 17, fontFamily: "Inter_700Bold", color: "#4285F4" },
  socialIconBox: { width: 30, height: 30, borderRadius: 8, alignItems: "center", justifyContent: "center" },
  appleA: { fontSize: 17, fontFamily: "Inter_700Bold" },
  socialBtnText: { flex: 1, fontSize: 14, fontFamily: "Inter_500Medium" },
  termsText: { fontSize: 11, fontFamily: "Inter_400Regular", textAlign: "center", marginTop: 24, lineHeight: 18 },
  stepIcon: { alignItems: "center", marginTop: 24, marginBottom: 24 },
  bigIconCircle: { width: 88, height: 88, borderRadius: 28, alignItems: "center", justifyContent: "center" },
  stepTitle: { fontSize: 26, fontFamily: "Inter_700Bold", textAlign: "center", marginBottom: 8 },
  stepSub: { fontSize: 14, fontFamily: "Inter_400Regular", textAlign: "center", lineHeight: 21, marginBottom: 4 },
  otpContainer: { marginTop: 28, borderRadius: 16, borderWidth: StyleSheet.hairlineWidth, alignItems: "center", paddingVertical: 8 },
  otpInput: { fontSize: 36, fontFamily: "Inter_700Bold", letterSpacing: 16, paddingVertical: 12, textAlign: "center", width: "100%" },
});
