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
import { MARKET_DATA, formatPrice } from "@/data/marketData";

const SWAPPABLE = ["BTC", "ETH", "BNB", "SOL", "ADA", "AVAX", "USDT", "USDC", "MATIC", "LINK", "DOT"];

export default function SwapScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { cexBalances, swapCoins } = useWallet();
  const topPad = Platform.OS === "web" ? 67 : insets.top;

  const [fromSymbol, setFromSymbol] = useState("USDT");
  const [toSymbol, setToSymbol] = useState("ETH");
  const [amount, setAmount] = useState("");
  const [showFromPicker, setShowFromPicker] = useState(false);
  const [showToPicker, setShowToPicker] = useState(false);
  const [slippage, setSlippage] = useState("0.5");

  const fromPrice = COIN_PRICES[fromSymbol] ?? 1;
  const toPrice = COIN_PRICES[toSymbol] ?? 1;
  const numAmount = parseFloat(amount) || 0;
  const usdValue = numAmount * fromPrice;
  const toAmount = toPrice > 0 ? usdValue / toPrice : 0;
  const rate = toPrice > 0 ? fromPrice / toPrice : 0;
  const fromBalance = cexBalances.find((c) => c.symbol === fromSymbol);
  const slippageAmount = toAmount * (parseFloat(slippage) / 100);
  const minReceived = toAmount - slippageAmount;
  const fee = usdValue * 0.001;

  const fromCoin = MARKET_DATA.find((c) => c.symbol === fromSymbol);
  const toCoin = MARKET_DATA.find((c) => c.symbol === toSymbol);

  const handleSwap = () => {
    if (numAmount <= 0) {
      Alert.alert("Invalid Amount", "Please enter an amount.");
      return;
    }
    if (!fromBalance || fromBalance.balance < numAmount) {
      Alert.alert("Insufficient Balance", `Not enough ${fromSymbol}.`);
      return;
    }
    const success = swapCoins(fromSymbol, toSymbol, numAmount);
    if (success) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      Alert.alert("Swap Successful!", `Swapped ${numAmount} ${fromSymbol} for ${toAmount.toFixed(6)} ${toSymbol}`);
      setAmount("");
    }
  };

  const handleFlip = () => {
    setFromSymbol(toSymbol);
    setToSymbol(fromSymbol);
    setAmount("");
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: topPad }]}>
        <Text style={[styles.title, { color: colors.foreground }]}>Swap</Text>
        <TouchableOpacity style={[styles.settingsBtn, { backgroundColor: colors.secondary }]}>
          <Feather name="settings" size={16} color={colors.mutedForeground} />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 100 }} showsVerticalScrollIndicator={false}>
        <View style={[styles.swapCard, { backgroundColor: colors.card }]}>
          <Text style={[styles.cardLabel, { color: colors.mutedForeground }]}>You Pay</Text>
          <View style={styles.tokenRow}>
            <TouchableOpacity style={[styles.tokenSelector, { backgroundColor: colors.secondary }]} onPress={() => setShowFromPicker(true)}>
              <View style={[styles.tokenIcon, { backgroundColor: colors.card }]}>
                <Text style={[styles.tokenIconText, { color: colors.primary }]}>{fromCoin?.logo ?? fromSymbol[0]}</Text>
              </View>
              <Text style={[styles.tokenSymbol, { color: colors.foreground }]}>{fromSymbol}</Text>
              <Feather name="chevron-down" size={14} color={colors.mutedForeground} />
            </TouchableOpacity>
            <TextInput
              style={[styles.amountInput, { color: colors.foreground }]}
              placeholder="0.00"
              placeholderTextColor={colors.mutedForeground}
              value={amount}
              onChangeText={setAmount}
              keyboardType="decimal-pad"
              textAlign="right"
            />
          </View>
          <View style={styles.balanceRow}>
            <Text style={[styles.balanceText, { color: colors.mutedForeground }]}>
              Balance: {fromBalance?.balance.toFixed(6) ?? "0"} {fromSymbol}
            </Text>
            <View style={styles.maxRow}>
              {["25%", "50%", "Max"].map((pct) => (
                <TouchableOpacity
                  key={pct}
                  style={[styles.pctBtn, { backgroundColor: colors.primary + "22" }]}
                  onPress={() => {
                    const bal = fromBalance?.balance ?? 0;
                    const frac = pct === "Max" ? 1 : parseInt(pct) / 100;
                    setAmount((bal * frac).toFixed(6));
                  }}
                >
                  <Text style={[styles.pctText, { color: colors.primary }]}>{pct}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
          {numAmount > 0 && (
            <Text style={[styles.usdHint, { color: colors.mutedForeground }]}>≈ ${usdValue.toFixed(2)}</Text>
          )}
        </View>

        <View style={styles.flipRow}>
          <View style={[styles.divider, { backgroundColor: colors.border }]} />
          <TouchableOpacity style={[styles.flipBtn, { backgroundColor: colors.primary }]} onPress={handleFlip}>
            <Feather name="arrow-down" size={18} color={colors.primaryForeground} />
          </TouchableOpacity>
          <View style={[styles.divider, { backgroundColor: colors.border }]} />
        </View>

        <View style={[styles.swapCard, { backgroundColor: colors.card }]}>
          <Text style={[styles.cardLabel, { color: colors.mutedForeground }]}>You Receive</Text>
          <View style={styles.tokenRow}>
            <TouchableOpacity style={[styles.tokenSelector, { backgroundColor: colors.secondary }]} onPress={() => setShowToPicker(true)}>
              <View style={[styles.tokenIcon, { backgroundColor: colors.card }]}>
                <Text style={[styles.tokenIconText, { color: colors.primary }]}>{toCoin?.logo ?? toSymbol[0]}</Text>
              </View>
              <Text style={[styles.tokenSymbol, { color: colors.foreground }]}>{toSymbol}</Text>
              <Feather name="chevron-down" size={14} color={colors.mutedForeground} />
            </TouchableOpacity>
            <Text style={[styles.receiveAmount, { color: numAmount > 0 ? colors.foreground : colors.mutedForeground }]}>
              {numAmount > 0 ? toAmount.toFixed(6) : "0.00"}
            </Text>
          </View>
          {numAmount > 0 && (
            <Text style={[styles.usdHint, { color: colors.mutedForeground }]}>≈ ${usdValue.toFixed(2)}</Text>
          )}
        </View>

        {numAmount > 0 && (
          <View style={[styles.detailsCard, { backgroundColor: colors.card }]}>
            <View style={styles.detailRow}>
              <Text style={[styles.detailLabel, { color: colors.mutedForeground }]}>Rate</Text>
              <Text style={[styles.detailValue, { color: colors.foreground }]}>1 {fromSymbol} = {rate.toFixed(6)} {toSymbol}</Text>
            </View>
            <View style={styles.detailRow}>
              <Text style={[styles.detailLabel, { color: colors.mutedForeground }]}>Slippage Tolerance</Text>
              <View style={styles.slippageRow}>
                {["0.1", "0.5", "1.0"].map((s) => (
                  <TouchableOpacity
                    key={s}
                    onPress={() => setSlippage(s)}
                    style={[styles.slippageChip, { backgroundColor: slippage === s ? colors.primary : colors.secondary }]}
                  >
                    <Text style={[styles.slippageText, { color: slippage === s ? colors.primaryForeground : colors.mutedForeground }]}>{s}%</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
            <View style={styles.detailRow}>
              <Text style={[styles.detailLabel, { color: colors.mutedForeground }]}>Min. Received</Text>
              <Text style={[styles.detailValue, { color: colors.foreground }]}>{minReceived.toFixed(6)} {toSymbol}</Text>
            </View>
            <View style={styles.detailRow}>
              <Text style={[styles.detailLabel, { color: colors.mutedForeground }]}>Fee (0.1%)</Text>
              <Text style={[styles.detailValue, { color: colors.foreground }]}>${fee.toFixed(4)}</Text>
            </View>
            <View style={styles.detailRow}>
              <Text style={[styles.detailLabel, { color: colors.mutedForeground }]}>Price Impact</Text>
              <Text style={[styles.detailValue, { color: colors.success }]}>{"<0.01%"}</Text>
            </View>
          </View>
        )}

        <TouchableOpacity
          style={[styles.swapBtn, { backgroundColor: colors.primary, opacity: numAmount > 0 ? 1 : 0.5 }]}
          onPress={handleSwap}
          disabled={numAmount <= 0}
          activeOpacity={0.85}
        >
          <Text style={[styles.swapBtnText, { color: colors.primaryForeground }]}>
            {numAmount > 0 ? `Swap ${fromSymbol} → ${toSymbol}` : "Enter Amount"}
          </Text>
        </TouchableOpacity>
      </ScrollView>

      <CoinPickerModal
        visible={showFromPicker}
        onClose={() => setShowFromPicker(false)}
        onSelect={(s) => { setFromSymbol(s); setShowFromPicker(false); setAmount(""); }}
        exclude={toSymbol}
        title="Select Token to Pay"
      />
      <CoinPickerModal
        visible={showToPicker}
        onClose={() => setShowToPicker(false)}
        onSelect={(s) => { setToSymbol(s); setShowToPicker(false); }}
        exclude={fromSymbol}
        title="Select Token to Receive"
      />
    </View>
  );
}

function CoinPickerModal({ visible, onClose, onSelect, exclude, title }: { visible: boolean; onClose: () => void; onSelect: (s: string) => void; exclude: string; title: string }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={[styles.pickerContainer, { backgroundColor: colors.background, paddingBottom: insets.bottom + 16 }]}>
        <View style={[styles.pickerHeader, { borderBottomColor: colors.border }]}>
          <TouchableOpacity onPress={onClose}>
            <Feather name="x" size={22} color={colors.foreground} />
          </TouchableOpacity>
          <Text style={[styles.pickerTitle, { color: colors.foreground }]}>{title}</Text>
          <View style={{ width: 22 }} />
        </View>
        <ScrollView>
          {SWAPPABLE.filter((s) => s !== exclude).map((sym) => {
            const coin = MARKET_DATA.find((c) => c.symbol === sym);
            const price = COIN_PRICES[sym] ?? 1;
            return (
              <TouchableOpacity key={sym} style={[styles.pickerRow, { borderBottomColor: colors.border }]} onPress={() => onSelect(sym)} activeOpacity={0.7}>
                <View style={[styles.pickerLogo, { backgroundColor: colors.secondary }]}>
                  <Text style={[styles.pickerLogoText, { color: colors.primary }]}>{coin?.logo ?? sym[0]}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.pickerSymbol, { color: colors.foreground }]}>{sym}</Text>
                  <Text style={[styles.pickerName, { color: colors.mutedForeground }]}>{coin?.name ?? sym}</Text>
                </View>
                <Text style={[styles.pickerPrice, { color: colors.foreground }]}>${formatPrice(price)}</Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 20, paddingBottom: 12 },
  title: { fontSize: 26, fontFamily: "Inter_700Bold" },
  settingsBtn: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  swapCard: { padding: 16, borderRadius: 16, gap: 12 },
  cardLabel: { fontSize: 12, fontFamily: "Inter_500Medium" },
  tokenRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  tokenSelector: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 20 },
  tokenIcon: { width: 28, height: 28, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  tokenIconText: { fontSize: 14, fontFamily: "Inter_700Bold" },
  tokenSymbol: { fontSize: 15, fontFamily: "Inter_700Bold" },
  amountInput: { flex: 1, fontSize: 26, fontFamily: "Inter_700Bold", marginLeft: 10 },
  receiveAmount: { flex: 1, fontSize: 26, fontFamily: "Inter_700Bold", textAlign: "right" },
  balanceRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  balanceText: { fontSize: 12, fontFamily: "Inter_400Regular" },
  maxRow: { flexDirection: "row", gap: 6 },
  pctBtn: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 4 },
  pctText: { fontSize: 11, fontFamily: "Inter_600SemiBold" },
  usdHint: { fontSize: 12, fontFamily: "Inter_400Regular" },
  flipRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 8 },
  divider: { flex: 1, height: 1 },
  flipBtn: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  detailsCard: { padding: 16, borderRadius: 16, gap: 12 },
  detailRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  detailLabel: { fontSize: 13, fontFamily: "Inter_400Regular" },
  detailValue: { fontSize: 13, fontFamily: "Inter_500Medium" },
  slippageRow: { flexDirection: "row", gap: 6 },
  slippageChip: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 6 },
  slippageText: { fontSize: 12, fontFamily: "Inter_600SemiBold" },
  swapBtn: { padding: 16, borderRadius: 14, alignItems: "center" },
  swapBtnText: { fontSize: 16, fontFamily: "Inter_700Bold" },
  pickerContainer: { flex: 1 },
  pickerHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: 16, borderBottomWidth: StyleSheet.hairlineWidth },
  pickerTitle: { fontSize: 16, fontFamily: "Inter_600SemiBold" },
  pickerRow: { flexDirection: "row", alignItems: "center", gap: 12, padding: 16, borderBottomWidth: StyleSheet.hairlineWidth },
  pickerLogo: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  pickerLogoText: { fontSize: 16, fontFamily: "Inter_700Bold" },
  pickerSymbol: { fontSize: 15, fontFamily: "Inter_600SemiBold" },
  pickerName: { fontSize: 12, fontFamily: "Inter_400Regular" },
  pickerPrice: { fontSize: 14, fontFamily: "Inter_500Medium" },
});
