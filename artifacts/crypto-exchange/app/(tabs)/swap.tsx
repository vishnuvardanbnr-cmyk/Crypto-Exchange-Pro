import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useFocusEffect } from "expo-router";
import React, { useCallback, useRef, useState } from "react";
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
import { useLivePrice } from "@/context/LivePriceContext";
import { MARKET_DATA, formatPrice } from "@/data/marketData";
import CoinLogo from "@/components/CoinLogo";

const SWAPPABLE = ["BTC", "ETH", "BNB", "SOL", "XRP", "ADA", "AVAX", "MATIC", "LINK", "DOT", "NEAR", "ARB", "OP", "APT", "SUI", "USDT", "USDC"];

export default function SwapScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { cexBalances, swapCoins } = useWallet();
  const { getPrice, connected } = useLivePrice();
  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const scrollRef = useRef<ScrollView>(null);
  useFocusEffect(useCallback(() => {
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, []));

  const [fromSymbol, setFromSymbol] = useState("USDT");
  const [toSymbol, setToSymbol] = useState("ETH");
  const [amount, setAmount] = useState("");
  const [showFromPicker, setShowFromPicker] = useState(false);
  const [showToPicker, setShowToPicker] = useState(false);
  const [slippage, setSlippage] = useState("0.5");

  const liveFrom = getPrice(fromSymbol);
  const liveTo = getPrice(toSymbol);
  const fromPrice = liveFrom > 0 ? liveFrom : (COIN_PRICES[fromSymbol] ?? 1);
  const toPrice = liveTo > 0 ? liveTo : (COIN_PRICES[toSymbol] ?? 1);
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
    if (numAmount <= 0) { Alert.alert("Enter Amount"); return; }
    if (!fromBalance || fromBalance.balance < numAmount) { Alert.alert("Insufficient Balance", `Not enough ${fromSymbol}.`); return; }
    const success = swapCoins(fromSymbol, toSymbol, numAmount, fromPrice, toPrice);
    if (success) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      Alert.alert("Swap Complete", `${numAmount} ${fromSymbol} → ${toAmount.toFixed(6)} ${toSymbol}`);
      setAmount("");
    }
  };

  const handleFlip = () => {
    setFromSymbol(toSymbol);
    setToSymbol(fromSymbol);
    setAmount("");
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  const pctSuffix = numAmount > 0 ? ` (${fromBalance ? ((numAmount / fromBalance.balance) * 100).toFixed(0) : 0}%)` : "";

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: topPad }]}>
        <Text style={[styles.title, { color: colors.foreground }]}>Swap</Text>
        <View style={styles.headerRight}>
          <View style={[styles.feeBadge, { backgroundColor: colors.secondary }]}>
            <Feather name="zap" size={11} color={colors.primary} />
            <Text style={[styles.feeText, { color: colors.primary }]}>0.1% fee</Text>
          </View>
          <TouchableOpacity style={[styles.iconBtn, { backgroundColor: colors.secondary }]}>
            <Feather name="settings" size={16} color={colors.mutedForeground} />
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView ref={scrollRef} contentContainerStyle={{ padding: 16, gap: 8, paddingBottom: 100 }} showsVerticalScrollIndicator={false}>
        {/* From card */}
        <View style={[styles.swapCard, { backgroundColor: colors.card }]}>
          <Text style={[styles.cardLabel, { color: colors.mutedForeground }]}>You Pay</Text>
          <View style={styles.tokenAmountRow}>
            <TouchableOpacity
              style={[styles.tokenPill, { backgroundColor: colors.secondary }]}
              onPress={() => setShowFromPicker(true)}
            >
              {fromCoin && <CoinLogo logo={fromCoin.logo} color={fromCoin.color} size={28} />}
              <Text style={[styles.tokenSymbolText, { color: colors.foreground }]}>{fromSymbol}</Text>
              <Feather name="chevron-down" size={13} color={colors.mutedForeground} />
            </TouchableOpacity>
            <TextInput
              style={[styles.bigAmountInput, { color: colors.foreground }]}
              placeholder="0"
              placeholderTextColor={colors.mutedForeground}
              value={amount}
              onChangeText={setAmount}
              keyboardType="decimal-pad"
              textAlign="right"
            />
          </View>
          <View style={styles.balanceFooter}>
            <Text style={[styles.balanceHint, { color: colors.mutedForeground }]}>
              Balance: {fromBalance?.balance.toFixed(fromBalance.balance > 10 ? 2 : 6) ?? "0"}
            </Text>
            <View style={styles.pctBtns}>
              {["25%", "50%", "Max"].map((p) => (
                <TouchableOpacity
                  key={p}
                  style={[styles.pctBtn, { backgroundColor: colors.primary + "18" }]}
                  onPress={() => {
                    const bal = fromBalance?.balance ?? 0;
                    const frac = p === "Max" ? 1 : parseInt(p) / 100;
                    setAmount((bal * frac).toFixed(6));
                  }}
                >
                  <Text style={[styles.pctBtnText, { color: colors.primary }]}>{p}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
          {numAmount > 0 && (
            <Text style={[styles.usdHint, { color: colors.mutedForeground }]}>≈ ${usdValue.toFixed(2)}{pctSuffix}</Text>
          )}
        </View>

        {/* Flip button */}
        <View style={styles.flipRow}>
          <View style={[styles.flipLine, { backgroundColor: colors.border }]} />
          <TouchableOpacity style={[styles.flipBtn, { backgroundColor: colors.primary }]} onPress={handleFlip} activeOpacity={0.8}>
            <Feather name="arrow-down" size={18} color={colors.primaryForeground} />
          </TouchableOpacity>
          <View style={[styles.flipLine, { backgroundColor: colors.border }]} />
        </View>

        {/* To card */}
        <View style={[styles.swapCard, { backgroundColor: colors.card }]}>
          <Text style={[styles.cardLabel, { color: colors.mutedForeground }]}>You Receive</Text>
          <View style={styles.tokenAmountRow}>
            <TouchableOpacity
              style={[styles.tokenPill, { backgroundColor: colors.secondary }]}
              onPress={() => setShowToPicker(true)}
            >
              {toCoin && <CoinLogo logo={toCoin.logo} color={toCoin.color} size={28} />}
              <Text style={[styles.tokenSymbolText, { color: colors.foreground }]}>{toSymbol}</Text>
              <Feather name="chevron-down" size={13} color={colors.mutedForeground} />
            </TouchableOpacity>
            <Text style={[styles.bigReceiveText, { color: numAmount > 0 ? colors.foreground : colors.mutedForeground }]}>
              {numAmount > 0 ? toAmount.toFixed(toAmount > 1 ? 4 : 6) : "0"}
            </Text>
          </View>
          {numAmount > 0 && (
            <Text style={[styles.usdHint, { color: colors.mutedForeground }]}>≈ ${usdValue.toFixed(2)}</Text>
          )}
        </View>

        {/* Rate badge */}
        <View style={[styles.rateBadge, { backgroundColor: colors.secondary }]}>
          <View style={[styles.rateLiveDot, { backgroundColor: connected ? "#00C087" : "#888" }]} />
          <Text style={[styles.rateText, { color: colors.foreground }]}>
            {numAmount > 0
              ? `1 ${fromSymbol} = ${rate.toFixed(fromSymbol === "USDT" || fromSymbol === "USDC" ? 6 : 4)} ${toSymbol}`
              : connected ? "Live rates · 0.1% fee" : "Connecting to price feed..."
            }
          </Text>
        </View>

        {/* Details card */}
        {numAmount > 0 && (
          <View style={[styles.detailCard, { backgroundColor: colors.card }]}>
            <View style={styles.slippageRow}>
              <Text style={[styles.detailLabel, { color: colors.mutedForeground }]}>Slippage</Text>
              <View style={styles.slippageChips}>
                {["0.1", "0.5", "1.0"].map((s) => (
                  <TouchableOpacity
                    key={s}
                    onPress={() => setSlippage(s)}
                    style={[styles.slippageChip, { backgroundColor: slippage === s ? colors.primary : colors.secondary }]}
                  >
                    <Text style={[styles.slippageChipText, { color: slippage === s ? colors.primaryForeground : colors.mutedForeground }]}>{s}%</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
            {[
              { label: "Min. Received", value: `${minReceived.toFixed(6)} ${toSymbol}` },
              { label: "Trading Fee", value: `$${fee.toFixed(4)}` },
              { label: "Price Impact", value: "<0.01%", valueColor: colors.success },
              { label: "Route", value: `${fromSymbol} → USDT → ${toSymbol}` },
            ].map((d) => (
              <View key={d.label} style={[styles.detailRow, { borderTopColor: colors.border }]}>
                <Text style={[styles.detailLabel, { color: colors.mutedForeground }]}>{d.label}</Text>
                <Text style={[styles.detailValue, { color: (d as any).valueColor ?? colors.foreground }]}>{d.value}</Text>
              </View>
            ))}
          </View>
        )}

        <TouchableOpacity
          style={[styles.swapBtn, { backgroundColor: numAmount > 0 ? colors.primary : colors.secondary }]}
          onPress={handleSwap}
          disabled={numAmount <= 0}
          activeOpacity={0.85}
        >
          <Text style={[styles.swapBtnText, { color: numAmount > 0 ? colors.primaryForeground : colors.mutedForeground }]}>
            {numAmount > 0 ? `Swap ${fromSymbol} for ${toSymbol}` : "Enter an amount"}
          </Text>
        </TouchableOpacity>
      </ScrollView>

      <CoinPickerModal
        visible={showFromPicker}
        onClose={() => setShowFromPicker(false)}
        onSelect={(s) => { setFromSymbol(s); setShowFromPicker(false); setAmount(""); }}
        exclude={toSymbol}
        title="Pay with"
      />
      <CoinPickerModal
        visible={showToPicker}
        onClose={() => setShowToPicker(false)}
        onSelect={(s) => { setToSymbol(s); setShowToPicker(false); }}
        exclude={fromSymbol}
        title="Receive"
      />
    </View>
  );
}

function CoinPickerModal({ visible, onClose, onSelect, exclude, title }: { visible: boolean; onClose: () => void; onSelect: (s: string) => void; exclude: string; title: string }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { getPrice, getTicker } = useLivePrice();
  const [search, setSearch] = useState("");

  const filtered = SWAPPABLE.filter((s) => s !== exclude && s.toLowerCase().includes(search.toLowerCase()));

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={[styles.pickerWrapper, { backgroundColor: colors.background, paddingBottom: insets.bottom + 16 }]}>
        <View style={[styles.pickerHeader, { borderBottomColor: colors.border }]}>
          <TouchableOpacity onPress={onClose}>
            <Feather name="x" size={22} color={colors.foreground} />
          </TouchableOpacity>
          <Text style={[styles.pickerTitle, { color: colors.foreground }]}>{title}</Text>
          <View style={{ width: 22 }} />
        </View>
        <View style={[styles.pickerSearch, { backgroundColor: colors.secondary }]}>
          <Feather name="search" size={14} color={colors.mutedForeground} />
          <TextInput
            style={[styles.pickerSearchInput, { color: colors.foreground }]}
            placeholder="Search..."
            placeholderTextColor={colors.mutedForeground}
            value={search}
            onChangeText={setSearch}
            autoFocus
          />
        </View>
        <ScrollView>
          {filtered.map((sym) => {
            const coin = MARKET_DATA.find((c) => c.symbol === sym);
            const liveP = getPrice(sym);
            const ticker = getTicker(sym);
            const price = liveP > 0 ? liveP : (COIN_PRICES[sym] ?? 1);
            const change24h = ticker ? ticker.change24h : (coin?.change24h ?? 0);
            return (
              <TouchableOpacity key={sym} style={[styles.pickerItem, { borderBottomColor: colors.border }]} onPress={() => { onSelect(sym); setSearch(""); }} activeOpacity={0.7}>
                {coin ? <CoinLogo logo={coin.logo} color={coin.color} size={42} /> : <View style={{ width: 42 }} />}
                <View style={{ flex: 1 }}>
                  <Text style={[styles.pickerItemSymbol, { color: colors.foreground }]}>{sym}</Text>
                  <Text style={[styles.pickerItemName, { color: colors.mutedForeground }]}>{coin?.name ?? sym}</Text>
                </View>
                <View style={{ alignItems: "flex-end" }}>
                  <Text style={[styles.pickerItemPrice, { color: colors.foreground }]}>${formatPrice(price)}</Text>
                  <Text style={[styles.pickerItemChange, { color: change24h >= 0 ? colors.success : colors.destructive }]}>
                    {change24h >= 0 ? "+" : ""}{change24h.toFixed(2)}%
                  </Text>
                </View>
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
  title: { fontSize: 24, fontFamily: "Inter_700Bold" },
  headerRight: { flexDirection: "row", alignItems: "center", gap: 8 },
  feeBadge: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 20 },
  feeText: { fontSize: 11, fontFamily: "Inter_600SemiBold" },
  iconBtn: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  swapCard: { padding: 18, borderRadius: 18, gap: 12 },
  cardLabel: { fontSize: 12, fontFamily: "Inter_600SemiBold", letterSpacing: 0.4 },
  tokenAmountRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  tokenPill: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 24 },
  tokenSymbolText: { fontSize: 16, fontFamily: "Inter_700Bold" },
  bigAmountInput: { flex: 1, fontSize: 28, fontFamily: "Inter_700Bold", marginLeft: 8 },
  bigReceiveText: { flex: 1, fontSize: 28, fontFamily: "Inter_700Bold", textAlign: "right" },
  balanceFooter: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  balanceHint: { fontSize: 12, fontFamily: "Inter_400Regular" },
  pctBtns: { flexDirection: "row", gap: 6 },
  pctBtn: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: 6 },
  pctBtnText: { fontSize: 11, fontFamily: "Inter_700Bold" },
  usdHint: { fontSize: 12, fontFamily: "Inter_400Regular" },
  flipRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 6 },
  flipLine: { flex: 1, height: 1 },
  flipBtn: { width: 42, height: 42, borderRadius: 21, alignItems: "center", justifyContent: "center" },
  rateBadge: { flexDirection: "row", alignItems: "center", gap: 8, alignSelf: "center", paddingHorizontal: 14, paddingVertical: 7, borderRadius: 20 },
  rateLiveDot: { width: 6, height: 6, borderRadius: 3 },
  rateText: { fontSize: 12, fontFamily: "Inter_600SemiBold" },
  detailCard: { borderRadius: 16, overflow: "hidden" },
  slippageRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", padding: 14 },
  slippageChips: { flexDirection: "row", gap: 6 },
  slippageChip: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8 },
  slippageChipText: { fontSize: 12, fontFamily: "Inter_600SemiBold" },
  detailRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 14, paddingVertical: 10, borderTopWidth: StyleSheet.hairlineWidth },
  detailLabel: { fontSize: 12, fontFamily: "Inter_400Regular" },
  detailValue: { fontSize: 12, fontFamily: "Inter_500Medium" },
  swapBtn: { padding: 17, borderRadius: 16, alignItems: "center" },
  swapBtnText: { fontSize: 16, fontFamily: "Inter_700Bold" },
  pickerWrapper: { flex: 1 },
  pickerHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: 16, borderBottomWidth: StyleSheet.hairlineWidth },
  pickerTitle: { fontSize: 16, fontFamily: "Inter_700Bold" },
  pickerSearch: { flexDirection: "row", alignItems: "center", gap: 8, margin: 16, padding: 11, borderRadius: 12 },
  pickerSearchInput: { flex: 1, fontSize: 14, fontFamily: "Inter_400Regular" },
  pickerItem: { flexDirection: "row", alignItems: "center", gap: 14, paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth },
  pickerItemSymbol: { fontSize: 15, fontFamily: "Inter_700Bold" },
  pickerItemName: { fontSize: 12, fontFamily: "Inter_400Regular" },
  pickerItemPrice: { fontSize: 14, fontFamily: "Inter_600SemiBold" },
  pickerItemChange: { fontSize: 11, fontFamily: "Inter_500Medium" },
});
