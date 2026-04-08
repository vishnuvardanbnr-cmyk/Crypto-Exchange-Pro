import { Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useState } from "react";
import {
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "@/context/ThemeContext";

const SECTIONS = [
  { id: "acceptance", title: "1. Acceptance of Terms", content: `By accessing or using CryptoX Exchange ("the Platform"), you agree to be bound by these Terms and Conditions. If you do not agree to these terms, please do not use the Platform.\n\nThese Terms constitute a legally binding agreement between you and CryptoX Exchange Ltd. ("CryptoX," "we," "us," or "our"). These Terms apply to all visitors, users, and others who access or use the Platform.` },
  { id: "eligibility", title: "2. Eligibility", content: `You must be at least 18 years of age to use CryptoX. By using the Platform, you represent and warrant that:\n\n• You are at least 18 years old\n• You have the legal capacity to enter into a binding contract\n• You are not prohibited from using financial services under applicable law\n• You are not a resident of a jurisdiction where cryptocurrency trading is prohibited\n• Your use of the Platform will not violate any applicable laws or regulations` },
  { id: "account", title: "3. Account Registration & Security", content: `To use certain features, you must create an account. You agree to:\n\n• Provide accurate, current, and complete information\n• Maintain and promptly update your account information\n• Maintain the security of your account credentials\n• Notify us immediately of any unauthorized access to your account\n• Accept responsibility for all activities occurring under your account\n\nYou may link multiple authentication methods (email/password, Google, Apple, or phone) to your account. You are solely responsible for all activity on your account regardless of the authentication method used.` },
  { id: "trading", title: "4. Trading Rules & Risks", content: `Cryptocurrency trading involves significant risk. You acknowledge that:\n\n• Cryptocurrency prices are highly volatile and unpredictable\n• You may lose some or all of your invested capital\n• Past performance does not indicate future results\n• Market data is provided for informational purposes only\n• Order execution depends on market conditions and liquidity\n\nSpot Trading: Market and limit orders are executed against real Binance order book liquidity. Execution is not guaranteed and may vary based on available liquidity.\n\nInstant Swap: Swaps are executed at the best available market rate. Prices may differ slightly from quoted rates due to market movements.` },
  { id: "earn", title: "5. Earn Products & Staking", content: `CryptoX offers earn products including flexible savings, fixed-term deposits, staking, and liquid staking. By participating:\n\n• Annual Percentage Yields (APY) are estimates and not guaranteed\n• APY rates may change based on market conditions and platform decisions\n• Fixed-term products lock your assets for the specified period\n• Early redemption may not be available for fixed-term products\n• Staking involves locking assets in blockchain validator nodes\n• Liquid staking tokens represent claims on staked assets and may trade at a premium or discount\n• Earn product availability is subject to change without notice` },
  { id: "wallet", title: "6. Wallet & Custody", content: `CEX Wallet (Custodial): Assets held in your CryptoX CEX wallet are held in custody by CryptoX on your behalf. We maintain control of private keys and are responsible for security.\n\nDEX Wallet (Self-Custody): Your DEx wallet private keys are generated and stored locally on your device. CryptoX does not have access to your private keys or seed phrase. You are solely responsible for securing your wallet. Loss of your seed phrase results in permanent loss of access.\n\nDeposits & Withdrawals: Cryptocurrency transactions are irreversible. Always double-check wallet addresses before initiating any transaction. CryptoX is not liable for funds sent to incorrect addresses.` },
  { id: "fees", title: "7. Fees & Charges", content: `CryptoX charges fees for certain services. Fee schedules are available on the Platform and may be updated from time to time. By using the Platform, you agree to pay all applicable fees.\n\n• Trading fees: Applied to all completed spot trades\n• Withdrawal fees: Network gas fees plus platform fee\n• Swap fees: Included in the exchange rate\n• Staking fees: Performance fee on staking rewards` },
  { id: "prohibited", title: "8. Prohibited Activities", content: `You agree not to engage in:\n\n• Money laundering, terrorist financing, or other illegal financial activities\n• Market manipulation, wash trading, or artificial price inflation\n• Using the Platform while in a prohibited jurisdiction\n• Attempting to bypass security measures or access controls\n• Creating multiple accounts to circumvent limits or sanctions\n• Using automated bots without prior written permission\n• Providing false information during KYC/AML verification\n• Any activity that violates applicable laws or regulations` },
  { id: "kyc", title: "9. KYC & AML Compliance", content: `CryptoX complies with applicable Know Your Customer (KYC) and Anti-Money Laundering (AML) regulations. We may:\n\n• Require identity verification before allowing certain features\n• Request additional documentation at any time\n• Suspend or terminate accounts that fail to complete verification\n• Report suspicious activity to relevant authorities\n• Freeze funds pending investigation of suspicious activity\n\nFailure to complete KYC verification may result in restricted access to Platform features.` },
  { id: "privacy", title: "10. Privacy & Data Protection", content: `Your privacy is important to us. Our Privacy Policy explains how we collect, use, and protect your personal data. By using the Platform, you consent to the collection and processing of your data as described in our Privacy Policy.\n\nWe use industry-standard encryption and security measures to protect your data. However, no system is completely secure, and we cannot guarantee absolute security of your information.` },
  { id: "liability", title: "11. Limitation of Liability", content: `To the maximum extent permitted by law, CryptoX shall not be liable for:\n\n• Trading losses or missed profit opportunities\n• Technical failures, outages, or delays\n• Unauthorized access to your account (if you failed to maintain security)\n• Actions of third-party service providers\n• Regulatory changes affecting your ability to trade\n• Force majeure events including natural disasters, wars, or government actions\n\nOur total liability for any claim shall not exceed the fees you paid in the 90 days preceding the claim.` },
  { id: "termination", title: "12. Termination", content: `We may suspend or terminate your account at any time, with or without cause, including for:\n\n• Violation of these Terms\n• Suspicious or fraudulent activity\n• Legal or regulatory requirements\n• Extended periods of inactivity\n\nYou may close your account at any time. Upon termination, you remain responsible for all obligations incurred prior to termination. Withdrawal of remaining funds is subject to applicable terms and verification requirements.` },
  { id: "changes", title: "13. Changes to Terms", content: `We reserve the right to modify these Terms at any time. Material changes will be notified via:\n\n• In-app notification\n• Email (if provided)\n• Prominent notice on the Platform\n\nContinued use of the Platform after changes constitutes acceptance of the revised Terms. If you do not agree to updated Terms, you must stop using the Platform and close your account.` },
  { id: "governing", title: "14. Governing Law", content: `These Terms shall be governed by and construed in accordance with the laws of the jurisdiction in which CryptoX Exchange Ltd. is incorporated, without regard to its conflict of law provisions.\n\nAny disputes arising from these Terms shall be subject to the exclusive jurisdiction of the courts of that jurisdiction, unless otherwise required by mandatory applicable law in your country of residence.` },
  { id: "contact", title: "15. Contact Information", content: `For questions about these Terms or the Platform:\n\nEmail: legal@cryptox.exchange\nSupport: Use the in-app Support chat for fastest response\nMailing Address: CryptoX Exchange Ltd.\n\nLast updated: January 1, 2025\nEffective date: January 1, 2025` },
];

export default function TermsScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [expanded, setExpanded] = useState<string | null>(null);
  const topPad = Platform.OS === "web" ? 67 : insets.top;

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: topPad, borderBottomColor: colors.border }]}>
        <TouchableOpacity onPress={() => router.back()}><Feather name="arrow-left" size={22} color={colors.foreground} /></TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.foreground }]}>Terms & Conditions</Text>
        <View style={{ width: 22 }} />
      </View>

      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }} showsVerticalScrollIndicator={false}>
        <View style={[styles.introCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={[styles.introIcon, { backgroundColor: colors.primary + "15" }]}>
            <Feather name="file-text" size={24} color={colors.primary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.introTitle, { color: colors.foreground }]}>CryptoX Exchange</Text>
            <Text style={[styles.introSub, { color: colors.mutedForeground }]}>Terms and Conditions · Privacy Policy</Text>
            <Text style={[styles.introDate, { color: colors.mutedForeground }]}>Last updated: January 1, 2025</Text>
          </View>
        </View>

        <Text style={[styles.intro, { color: colors.mutedForeground }]}>
          Please read these Terms and Conditions carefully before using CryptoX Exchange. Tap any section to expand it.
        </Text>

        {SECTIONS.map((section) => (
          <TouchableOpacity
            key={section.id}
            style={[styles.sectionCard, { backgroundColor: colors.card, borderColor: expanded === section.id ? colors.primary : colors.border }]}
            onPress={() => setExpanded(expanded === section.id ? null : section.id)}
            activeOpacity={0.8}
          >
            <View style={styles.sectionHeader}>
              <Text style={[styles.sectionTitle, { color: colors.foreground }]}>{section.title}</Text>
              <Feather name={expanded === section.id ? "chevron-up" : "chevron-down"} size={18} color={colors.mutedForeground} />
            </View>
            {expanded === section.id && (
              <Text style={[styles.sectionContent, { color: colors.mutedForeground }]}>{section.content}</Text>
            )}
          </TouchableOpacity>
        ))}

        <View style={[styles.footerCard, { backgroundColor: colors.secondary, borderColor: colors.border }]}>
          <Feather name="info" size={16} color={colors.mutedForeground} />
          <Text style={[styles.footerText, { color: colors.mutedForeground }]}>
            By using CryptoX, you agree to all terms above. Questions? Contact us through{" "}
            <Text style={{ color: colors.primary }} onPress={() => router.push("/support")}>Live Support</Text>.
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 20, paddingBottom: 12, borderBottomWidth: StyleSheet.hairlineWidth },
  headerTitle: { fontSize: 18, fontFamily: "Inter_700Bold" },
  introCard: { flexDirection: "row", alignItems: "center", gap: 14, padding: 16, borderRadius: 16, borderWidth: 1, marginBottom: 12 },
  introIcon: { width: 50, height: 50, borderRadius: 16, alignItems: "center", justifyContent: "center" },
  introTitle: { fontSize: 15, fontFamily: "Inter_700Bold" },
  introSub: { fontSize: 12, fontFamily: "Inter_400Regular", marginTop: 2 },
  introDate: { fontSize: 11, fontFamily: "Inter_400Regular", marginTop: 2 },
  intro: { fontSize: 13, fontFamily: "Inter_400Regular", lineHeight: 20, marginBottom: 14 },
  sectionCard: { borderRadius: 14, borderWidth: 1, marginBottom: 8, overflow: "hidden" },
  sectionHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: 14 },
  sectionTitle: { fontSize: 13, fontFamily: "Inter_600SemiBold", flex: 1, marginRight: 8 },
  sectionContent: { fontSize: 13, fontFamily: "Inter_400Regular", lineHeight: 20, paddingHorizontal: 14, paddingBottom: 14 },
  footerCard: { flexDirection: "row", alignItems: "flex-start", gap: 10, padding: 14, borderRadius: 14, borderWidth: 1, marginTop: 8 },
  footerText: { fontSize: 12, fontFamily: "Inter_400Regular", flex: 1, lineHeight: 18 },
});
