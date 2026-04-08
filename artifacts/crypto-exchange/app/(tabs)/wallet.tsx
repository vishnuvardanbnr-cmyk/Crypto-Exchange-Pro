import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import React, { useState } from "react";
import {
  Alert,
  Modal,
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
import { useWallet, COIN_PRICES } from "@/context/WalletContext";
import { SEED_PHRASE, formatPrice } from "@/data/marketData";
import PortfolioHeader from "@/components/PortfolioHeader";

type WalletTab = "CEX" | "DEX";

export default function WalletScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { cexBalances, dexBalances, transactions, totalCexUsd, totalDexUsd, dexAddress, seedRevealed, revealSeed, depositToDex } = useWallet();
  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const [activeTab, setActiveTab] = useState<WalletTab>("CEX");
  const [showSeed, setShowSeed] = useState(false);
  const [showDepositModal, setShowDepositModal] = useState(false);
  const [depositSymbol, setDepositSymbol] = useState("ETH");
  const [depositAmount, setDepositAmount] = useState("");

  const balances = activeTab === "CEX" ? cexBalances : dexBalances;
  const totalUsd = activeTab === "CEX" ? totalCexUsd : totalDexUsd;

  const handleRevealSeed = () => {
    Alert.alert(
      "Security Warning",
      "Never share your seed phrase with anyone. Anyone with your seed phrase has full access to your wallet.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "I Understand, Reveal",
          style: "destructive",
          onPress: () => {
            revealSeed();
            setShowSeed(true);
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
          },
        },
      ]
    );
  };

  const handleDeposit = () => {
    const amount = parseFloat(depositAmount);
    if (!amount || amount <= 0) {
      Alert.alert("Invalid Amount");
      return;
    }
    const cexBal = cexBalances.find((c) => c.symbol === depositSymbol);
    if (!cexBal || cexBal.balance < amount) {
      Alert.alert("Insufficient Balance", `Not enough ${depositSymbol} in CEX wallet.`);
      return;
    }
    depositToDex(depositSymbol, amount);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    Alert.alert("Success", `Moved ${amount} ${depositSymbol} to DEX wallet`);
    setDepositAmount("");
    setShowDepositModal(false);
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: topPad }]}>
        <Text style={[styles.title, { color: colors.foreground }]}>Wallet</Text>
        <View style={styles.headerActions}>
          <TouchableOpacity style={[styles.headerBtn, { backgroundColor: colors.secondary }]}>
            <Feather name="qr-code" size={16} color={colors.mutedForeground} />
          </TouchableOpacity>
          <TouchableOpacity style={[styles.headerBtn, { backgroundColor: colors.secondary }]}>
            <Feather name="clock" size={16} color={colors.mutedForeground} />
          </TouchableOpacity>
        </View>
      </View>

      <View style={[styles.tabRow, { borderBottomColor: colors.border }]}>
        {(["CEX", "DEX"] as WalletTab[]).map((tab) => (
          <TouchableOpacity
            key={tab}
            onPress={() => setActiveTab(tab)}
            style={[styles.tabBtn, { borderBottomColor: activeTab === tab ? colors.primary : "transparent" }]}
          >
            <Text style={[styles.tabText, { color: activeTab === tab ? colors.primary : colors.mutedForeground }]}>
              {tab === "CEX" ? "Centralized" : "Decentralized"}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <ScrollView contentContainerStyle={{ paddingBottom: 100 }} showsVerticalScrollIndicator={false}>
        <View style={[styles.balanceSection, { backgroundColor: colors.card, margin: 16, borderRadius: 16 }]}>
          <PortfolioHeader totalUsd={totalUsd} title={activeTab === "CEX" ? "Exchange Balance" : "Wallet Balance"} />
          {activeTab === "CEX" ? (
            <View style={styles.actionRow}>
              <ActionBtn icon="arrow-down-circle" label="Deposit" color={colors.success} onPress={() => {}} />
              <ActionBtn icon="arrow-up-circle" label="Withdraw" color={colors.destructive} onPress={() => {}} />
              <ActionBtn icon="send" label="Transfer" color={colors.primary} onPress={() => setShowDepositModal(true)} />
              <ActionBtn icon="bar-chart-2" label="History" color={colors.mutedForeground} onPress={() => {}} />
            </View>
          ) : (
            <View style={{ paddingHorizontal: 16, paddingBottom: 16, gap: 10 }}>
              <View style={[styles.addressBox, { backgroundColor: colors.secondary }]}>
                <Text style={[styles.addressLabel, { color: colors.mutedForeground }]}>Wallet Address</Text>
                <Text style={[styles.addressText, { color: colors.foreground }]} numberOfLines={1}>{dexAddress}</Text>
                <TouchableOpacity onPress={() => Haptics.selectionAsync()}>
                  <Feather name="copy" size={14} color={colors.primary} />
                </TouchableOpacity>
              </View>
              <View style={styles.dexActions}>
                <TouchableOpacity style={[styles.dexActionBtn, { backgroundColor: colors.success + "22", borderColor: colors.success + "44" }]} onPress={() => setShowDepositModal(true)}>
                  <Feather name="arrow-down" size={16} color={colors.success} />
                  <Text style={[styles.dexActionText, { color: colors.success }]}>Move from CEX</Text>
                </TouchableOpacity>
                {!seedRevealed ? (
                  <TouchableOpacity style={[styles.dexActionBtn, { backgroundColor: colors.destructive + "22", borderColor: colors.destructive + "44" }]} onPress={handleRevealSeed}>
                    <Feather name="key" size={16} color={colors.destructive} />
                    <Text style={[styles.dexActionText, { color: colors.destructive }]}>Backup Seed</Text>
                  </TouchableOpacity>
                ) : (
                  <TouchableOpacity style={[styles.dexActionBtn, { backgroundColor: colors.secondary, borderColor: colors.border }]} onPress={() => setShowSeed(true)}>
                    <Feather name="eye" size={16} color={colors.mutedForeground} />
                    <Text style={[styles.dexActionText, { color: colors.mutedForeground }]}>View Seed</Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>
          )}
        </View>

        <Text style={[styles.sectionTitle, { color: colors.mutedForeground, paddingHorizontal: 20, marginBottom: 8 }]}>
          {activeTab === "CEX" ? "YOUR ASSETS" : "DEX ASSETS"}
        </Text>

        {balances.length === 0 ? (
          <View style={styles.emptyState}>
            <Feather name="inbox" size={40} color={colors.mutedForeground} />
            <Text style={[styles.emptyTitle, { color: colors.foreground }]}>No assets yet</Text>
            <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>
              {activeTab === "DEX" ? "Move assets from your CEX wallet to get started." : "Buy crypto to get started."}
            </Text>
          </View>
        ) : (
          balances.map((coin) => {
            const pct = totalUsd > 0 ? (coin.usdValue / totalUsd) * 100 : 0;
            const isPos = coin.change24h >= 0;
            return (
              <View key={coin.symbol} style={[styles.assetRow, { borderBottomColor: colors.border }]}>
                <View style={[styles.assetLogo, { backgroundColor: colors.secondary }]}>
                  <Text style={[styles.assetLogoText, { color: colors.primary }]}>{coin.logo}</Text>
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <View style={styles.assetTop}>
                    <Text style={[styles.assetSymbol, { color: colors.foreground }]}>{coin.symbol}</Text>
                    <Text style={[styles.assetUsd, { color: colors.foreground }]}>${coin.usdValue.toFixed(2)}</Text>
                  </View>
                  <View style={styles.assetBottom}>
                    <Text style={[styles.assetBalance, { color: colors.mutedForeground }]}>{coin.balance.toFixed(6)} · {pct.toFixed(1)}%</Text>
                    <Text style={[styles.assetChange, { color: isPos ? colors.success : colors.destructive }]}>
                      {isPos ? "+" : ""}{coin.change24h.toFixed(2)}%
                    </Text>
                  </View>
                  <View style={[styles.pctBar, { backgroundColor: colors.secondary }]}>
                    <View style={[styles.pctFill, { width: `${pct}%` as any, backgroundColor: colors.primary }]} />
                  </View>
                </View>
              </View>
            );
          })
        )}

        {transactions.length > 0 && (
          <>
            <Text style={[styles.sectionTitle, { color: colors.mutedForeground, paddingHorizontal: 20, marginTop: 16, marginBottom: 8 }]}>RECENT ACTIVITY</Text>
            {transactions.slice(0, 10).map((tx) => {
              const typeColors: Record<string, string> = {
                buy: colors.success,
                sell: colors.destructive,
                swap: colors.primary,
                stake: colors.primary,
                unstake: colors.mutedForeground,
                earn: colors.primary,
                deposit: colors.success,
                withdraw: colors.destructive,
              };
              const typeIcons: Record<string, string> = {
                buy: "arrow-down-circle",
                sell: "arrow-up-circle",
                swap: "refresh-cw",
                stake: "lock",
                unstake: "unlock",
                earn: "percent",
                deposit: "arrow-down",
                withdraw: "arrow-up",
              };
              const col = typeColors[tx.type] ?? colors.foreground;
              const icon = typeIcons[tx.type] ?? "activity";
              return (
                <View key={tx.id} style={[styles.txRow, { borderBottomColor: colors.border }]}>
                  <View style={[styles.txIcon, { backgroundColor: col + "22" }]}>
                    <Feather name={icon as any} size={16} color={col} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.txType, { color: colors.foreground }]}>{tx.type.charAt(0).toUpperCase() + tx.type.slice(1)} {tx.symbol}</Text>
                    <Text style={[styles.txTime, { color: colors.mutedForeground }]}>{new Date(tx.timestamp).toLocaleDateString()}</Text>
                  </View>
                  <View style={{ alignItems: "flex-end" }}>
                    <Text style={[styles.txAmount, { color: colors.foreground }]}>{tx.amount.toFixed(4)}</Text>
                    <Text style={[styles.txUsd, { color: colors.mutedForeground }]}>${tx.usdValue.toFixed(2)}</Text>
                  </View>
                </View>
              );
            })}
          </>
        )}
      </ScrollView>

      <Modal visible={showSeed} animationType="fade" transparent onRequestClose={() => setShowSeed(false)}>
        <View style={styles.modalOverlay}>
          <View style={[styles.seedModal, { backgroundColor: colors.card }]}>
            <Text style={[styles.seedTitle, { color: colors.foreground }]}>Recovery Phrase</Text>
            <View style={[styles.warningBox, { backgroundColor: colors.destructive + "15" }]}>
              <Feather name="alert-triangle" size={14} color={colors.destructive} />
              <Text style={[styles.warningText, { color: colors.destructive }]}>Never share this with anyone</Text>
            </View>
            <View style={styles.seedGrid}>
              {SEED_PHRASE.map((word, i) => (
                <View key={i} style={[styles.seedWord, { backgroundColor: colors.secondary }]}>
                  <Text style={[styles.seedNum, { color: colors.mutedForeground }]}>{i + 1}</Text>
                  <Text style={[styles.seedWordText, { color: colors.foreground }]}>{word}</Text>
                </View>
              ))}
            </View>
            <TouchableOpacity style={[styles.closeModalBtn, { backgroundColor: colors.primary }]} onPress={() => setShowSeed(false)}>
              <Text style={[styles.closeModalText, { color: colors.primaryForeground }]}>I've Backed Up My Phrase</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <Modal visible={showDepositModal} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setShowDepositModal(false)}>
        <View style={[styles.depositContainer, { backgroundColor: colors.background, paddingBottom: insets.bottom + 16 }]}>
          <View style={[styles.depositHeader, { borderBottomColor: colors.border }]}>
            <TouchableOpacity onPress={() => setShowDepositModal(false)}>
              <Feather name="x" size={22} color={colors.foreground} />
            </TouchableOpacity>
            <Text style={[styles.depositTitle, { color: colors.foreground }]}>
              {activeTab === "CEX" ? "Move to DEX Wallet" : "Move from CEX"}
            </Text>
            <View style={{ width: 22 }} />
          </View>
          <View style={{ padding: 20, gap: 16 }}>
            <Text style={[styles.depositLabel, { color: colors.mutedForeground }]}>Select Asset</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
              {cexBalances.filter((c) => c.balance > 0).map((coin) => (
                <TouchableOpacity
                  key={coin.symbol}
                  onPress={() => setDepositSymbol(coin.symbol)}
                  style={[styles.assetChip, { backgroundColor: depositSymbol === coin.symbol ? colors.primary : colors.secondary }]}
                >
                  <Text style={[styles.assetChipText, { color: depositSymbol === coin.symbol ? colors.primaryForeground : colors.foreground }]}>{coin.symbol}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
            <View style={[styles.depositInput, { borderColor: colors.border }]}>
              <Text style={[styles.depositLabel, { color: colors.mutedForeground }]}>Amount ({depositSymbol})</Text>
              <TextInput
                style={[styles.depositInputField, { color: colors.foreground }]}
                placeholder="0.00"
                placeholderTextColor={colors.mutedForeground}
                value={depositAmount}
                onChangeText={setDepositAmount}
                keyboardType="decimal-pad"
              />
              <Text style={[styles.depositBalance, { color: colors.mutedForeground }]}>
                Available: {cexBalances.find((c) => c.symbol === depositSymbol)?.balance.toFixed(6) ?? "0"}
              </Text>
            </View>
            <TouchableOpacity style={[styles.depositBtn, { backgroundColor: colors.primary }]} onPress={handleDeposit} activeOpacity={0.85}>
              <Text style={[styles.depositBtnText, { color: colors.primaryForeground }]}>Confirm Transfer</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

function ActionBtn({ icon, label, color, onPress }: { icon: string; label: string; color: string; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <TouchableOpacity style={styles.actionBtn} onPress={onPress} activeOpacity={0.7}>
      <View style={[styles.actionBtnIcon, { backgroundColor: color + "22" }]}>
        <Feather name={icon as any} size={20} color={color} />
      </View>
      <Text style={[styles.actionBtnLabel, { color: colors.mutedForeground }]}>{label}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 20, paddingBottom: 12 },
  title: { fontSize: 26, fontFamily: "Inter_700Bold" },
  headerActions: { flexDirection: "row", gap: 8 },
  headerBtn: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  tabRow: { flexDirection: "row", paddingHorizontal: 16, borderBottomWidth: StyleSheet.hairlineWidth, marginBottom: 4 },
  tabBtn: { flex: 1, paddingVertical: 12, alignItems: "center", borderBottomWidth: 2 },
  tabText: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
  balanceSection: { overflow: "hidden" },
  actionRow: { flexDirection: "row", paddingHorizontal: 16, paddingBottom: 16, justifyContent: "space-around" },
  actionBtn: { alignItems: "center", gap: 6 },
  actionBtnIcon: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center" },
  actionBtnLabel: { fontSize: 12, fontFamily: "Inter_500Medium" },
  addressBox: { padding: 12, borderRadius: 10, gap: 4, flexDirection: "row", alignItems: "center" },
  addressLabel: { fontSize: 11, fontFamily: "Inter_400Regular" },
  addressText: { flex: 1, fontSize: 12, fontFamily: "Inter_500Medium" },
  dexActions: { flexDirection: "row", gap: 10 },
  dexActionBtn: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, padding: 12, borderRadius: 10, borderWidth: 1 },
  dexActionText: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
  sectionTitle: { fontSize: 11, fontFamily: "Inter_600SemiBold", letterSpacing: 1 },
  assetRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 20, paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth },
  assetLogo: { width: 42, height: 42, borderRadius: 21, alignItems: "center", justifyContent: "center" },
  assetLogoText: { fontSize: 16, fontFamily: "Inter_700Bold" },
  assetTop: { flexDirection: "row", justifyContent: "space-between" },
  assetSymbol: { fontSize: 14, fontFamily: "Inter_600SemiBold" },
  assetUsd: { fontSize: 14, fontFamily: "Inter_600SemiBold" },
  assetBottom: { flexDirection: "row", justifyContent: "space-between" },
  assetBalance: { fontSize: 12, fontFamily: "Inter_400Regular" },
  assetChange: { fontSize: 12, fontFamily: "Inter_500Medium" },
  pctBar: { height: 2, borderRadius: 1, marginTop: 4 },
  pctFill: { height: 2, borderRadius: 1 },
  txRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 20, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth },
  txIcon: { width: 38, height: 38, borderRadius: 19, alignItems: "center", justifyContent: "center" },
  txType: { fontSize: 14, fontFamily: "Inter_500Medium" },
  txTime: { fontSize: 11, fontFamily: "Inter_400Regular" },
  txAmount: { fontSize: 14, fontFamily: "Inter_600SemiBold" },
  txUsd: { fontSize: 11, fontFamily: "Inter_400Regular" },
  emptyState: { alignItems: "center", padding: 40, gap: 12 },
  emptyTitle: { fontSize: 17, fontFamily: "Inter_600SemiBold" },
  emptyText: { fontSize: 13, fontFamily: "Inter_400Regular", textAlign: "center", lineHeight: 20 },
  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.7)", justifyContent: "center", alignItems: "center", padding: 20 },
  seedModal: { width: "100%", borderRadius: 20, padding: 20, gap: 16 },
  seedTitle: { fontSize: 18, fontFamily: "Inter_700Bold", textAlign: "center" },
  warningBox: { flexDirection: "row", alignItems: "center", gap: 8, padding: 10, borderRadius: 8 },
  warningText: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
  seedGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  seedWord: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 10, paddingVertical: 7, borderRadius: 8, minWidth: "30%" },
  seedNum: { fontSize: 11, fontFamily: "Inter_400Regular" },
  seedWordText: { fontSize: 14, fontFamily: "Inter_600SemiBold" },
  closeModalBtn: { padding: 16, borderRadius: 12, alignItems: "center" },
  closeModalText: { fontSize: 15, fontFamily: "Inter_700Bold" },
  depositContainer: { flex: 1 },
  depositHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: 16, borderBottomWidth: StyleSheet.hairlineWidth },
  depositTitle: { fontSize: 16, fontFamily: "Inter_600SemiBold" },
  depositLabel: { fontSize: 13, fontFamily: "Inter_500Medium" },
  depositInput: { borderWidth: 1, borderRadius: 12, padding: 16, gap: 8 },
  depositInputField: { fontSize: 22, fontFamily: "Inter_700Bold" },
  depositBalance: { fontSize: 12, fontFamily: "Inter_400Regular" },
  assetChip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20 },
  assetChipText: { fontSize: 14, fontFamily: "Inter_600SemiBold" },
  depositBtn: { padding: 16, borderRadius: 12, alignItems: "center" },
  depositBtnText: { fontSize: 16, fontFamily: "Inter_700Bold" },
});
