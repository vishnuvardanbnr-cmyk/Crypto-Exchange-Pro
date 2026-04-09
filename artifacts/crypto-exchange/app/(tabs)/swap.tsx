import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useFocusEffect } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Alert,
  Animated,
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

const SWAPPABLE = ["BTC","ETH","BNB","SOL","XRP","ADA","AVAX","MATIC","LINK","DOT","NEAR","ARB","OP","APT","SUI","USDT","USDC"];
const HISTORY_KEY = "cryptox_swap_history_v1";
const PAGE_SIZE = 5;

type SwapRecord = {
  id: string;
  fromSymbol: string;
  toSymbol: string;
  fromAmount: number;
  toAmount: number;
  usdValue: number;
  rate: number;
  fee: number;
  timestamp: number;
};

export default function SwapScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { cexBalances, swapCoins } = useWallet();
  const { getPrice, getTicker, connected } = useLivePrice();
  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const scrollRef = useRef<ScrollView>(null);

  const [fromSymbol, setFromSymbol] = useState("USDT");
  const [toSymbol, setToSymbol] = useState("ETH");
  const [amount, setAmount] = useState("");
  const [showFromPicker, setShowFromPicker] = useState(false);
  const [showToPicker, setShowToPicker] = useState(false);
  const [slippage, setSlippage] = useState("0.5");
  const [showSlippage, setShowSlippage] = useState(false);
  const [swapping, setSwapping] = useState(false);
  const [history, setHistory] = useState<SwapRecord[]>([]);
  const [page, setPage] = useState(0);
  const flipAnim = useRef(new Animated.Value(0)).current;

  useFocusEffect(useCallback(() => {
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, []));

  useEffect(() => {
    AsyncStorage.getItem(HISTORY_KEY).then(raw => {
      if (raw) setHistory(JSON.parse(raw));
    });
  }, []);

  const liveFrom = getPrice(fromSymbol);
  const liveTo = getPrice(toSymbol);
  const fromPrice = liveFrom > 0 ? liveFrom : (COIN_PRICES[fromSymbol] ?? 1);
  const toPrice = liveTo > 0 ? liveTo : (COIN_PRICES[toSymbol] ?? 1);
  const numAmount = parseFloat(amount) || 0;
  const usdValue = numAmount * fromPrice;
  const toAmount = toPrice > 0 ? usdValue / toPrice : 0;
  const rate = toPrice > 0 ? fromPrice / toPrice : 0;
  const fromBalance = cexBalances.find(c => c.symbol === fromSymbol);
  const slippageAmount = toAmount * (parseFloat(slippage) / 100);
  const minReceived = toAmount - slippageAmount;
  const fee = usdValue * 0.001;
  const fromCoin = MARKET_DATA.find(c => c.symbol === fromSymbol);
  const toCoin = MARKET_DATA.find(c => c.symbol === toSymbol);
  const fromTicker = getTicker(fromSymbol);
  const change = fromTicker?.change24h ?? fromCoin?.change24h ?? 0;

  const totalPages = Math.ceil(history.length / PAGE_SIZE);
  const pagedHistory = history.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);

  const saveHistory = async (records: SwapRecord[]) => {
    setHistory(records);
    await AsyncStorage.setItem(HISTORY_KEY, JSON.stringify(records));
  };

  const handleFlip = () => {
    setFromSymbol(toSymbol);
    setToSymbol(fromSymbol);
    setAmount("");
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    Animated.sequence([
      Animated.timing(flipAnim, { toValue: 1, duration: 200, useNativeDriver: true }),
      Animated.timing(flipAnim, { toValue: 0, duration: 200, useNativeDriver: true }),
    ]).start();
  };

  const handleSwap = async () => {
    if (numAmount <= 0) { Alert.alert("Enter Amount"); return; }
    if (!fromBalance || fromBalance.balance < numAmount) {
      Alert.alert("Insufficient Balance", `Not enough ${fromSymbol}.`); return;
    }
    setSwapping(true);
    await new Promise(r => setTimeout(r, 800));
    const success = swapCoins(fromSymbol, toSymbol, numAmount, fromPrice, toPrice);
    if (success) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      const record: SwapRecord = {
        id: Date.now().toString(),
        fromSymbol, toSymbol, fromAmount: numAmount, toAmount,
        usdValue, rate, fee, timestamp: Date.now(),
      };
      const updated = [record, ...history].slice(0, 100);
      await saveHistory(updated);
      setPage(0);
      setAmount("");
    }
    setSwapping(false);
  };

  const flipRotate = flipAnim.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "180deg"] });

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: topPad, backgroundColor: colors.background }]}>
        <View>
          <Text style={[styles.title, { color: colors.foreground }]}>Swap</Text>
          <Text style={{ fontSize: 12, fontFamily: "Inter_400Regular", color: colors.mutedForeground }}>
            Instant token exchange
          </Text>
        </View>
        <View style={styles.headerRight}>
          <View style={[styles.feeBadge, { backgroundColor: "#F0B90B15", borderWidth: 1, borderColor: "#F0B90B30" }]}>
            <Feather name="zap" size={11} color="#F0B90B" />
            <Text style={{ fontSize: 11, fontFamily: "Inter_600SemiBold", color: "#F0B90B" }}>0.1% fee</Text>
          </View>
          <TouchableOpacity
            style={[styles.iconBtn, { backgroundColor: colors.secondary }]}
            onPress={() => setShowSlippage(true)}
          >
            <Feather name="sliders" size={15} color={colors.mutedForeground} />
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView ref={scrollRef} contentContainerStyle={{ padding: 16, gap: 4, paddingBottom: 120 }} showsVerticalScrollIndicator={false}>

        {/* ── From card ── */}
        <View style={[styles.swapCard, { backgroundColor: colors.card }]}>
          <View style={styles.cardLabelRow}>
            <Text style={[styles.cardLabel, { color: colors.mutedForeground }]}>You Pay</Text>
            {fromTicker && (
              <Text style={{ fontSize: 11, fontFamily: "Inter_500Medium", color: change >= 0 ? "#0ECB81" : "#F6465D" }}>
                {change >= 0 ? "▲" : "▼"} {Math.abs(change).toFixed(2)}% today
              </Text>
            )}
          </View>

          <View style={styles.tokenAmountRow}>
            <TouchableOpacity
              style={[styles.tokenPill, { backgroundColor: colors.secondary }]}
              onPress={() => setShowFromPicker(true)}
              activeOpacity={0.75}
            >
              {fromCoin && <CoinLogo logo={fromCoin.logo} color={fromCoin.color} size={26} />}
              <Text style={[styles.tokenSymbolText, { color: colors.foreground }]}>{fromSymbol}</Text>
              <Feather name="chevron-down" size={13} color={colors.mutedForeground} />
            </TouchableOpacity>
            <TextInput
              style={[styles.bigAmountInput, { color: colors.foreground }]}
              placeholder="0"
              placeholderTextColor={colors.border}
              value={amount}
              onChangeText={setAmount}
              keyboardType="decimal-pad"
              textAlign="right"
            />
          </View>

          <View style={styles.balanceFooter}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
              <Feather name="credit-card" size={11} color={colors.mutedForeground} />
              <Text style={[styles.balanceHint, { color: colors.mutedForeground }]}>
                {fromBalance?.balance.toFixed(fromBalance.balance > 10 ? 2 : 6) ?? "0.00"} {fromSymbol}
              </Text>
            </View>
            <View style={styles.pctBtns}>
              {["25%", "50%", "Max"].map(p => (
                <TouchableOpacity
                  key={p}
                  style={[styles.pctBtn, { backgroundColor: colors.primary + "20", borderWidth: 1, borderColor: colors.primary + "40" }]}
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
            <Text style={[styles.usdHint, { color: colors.mutedForeground }]}>
              ≈ ${usdValue.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </Text>
          )}
        </View>

        {/* ── Flip button ── */}
        <View style={styles.flipRow}>
          <View style={[styles.flipLine, { backgroundColor: colors.border }]} />
          <Animated.View style={{ transform: [{ rotate: flipRotate }] }}>
            <TouchableOpacity
              style={[styles.flipBtn, { backgroundColor: colors.primary, shadowColor: colors.primary, shadowOpacity: 0.4, shadowRadius: 10, elevation: 6 }]}
              onPress={handleFlip}
              activeOpacity={0.8}
            >
              <Feather name="arrow-down" size={18} color={colors.primaryForeground} />
            </TouchableOpacity>
          </Animated.View>
          <View style={[styles.flipLine, { backgroundColor: colors.border }]} />
        </View>

        {/* ── To card ── */}
        <View style={[styles.swapCard, { backgroundColor: colors.card }]}>
          <Text style={[styles.cardLabel, { color: colors.mutedForeground }]}>You Receive</Text>
          <View style={styles.tokenAmountRow}>
            <TouchableOpacity
              style={[styles.tokenPill, { backgroundColor: colors.secondary }]}
              onPress={() => setShowToPicker(true)}
              activeOpacity={0.75}
            >
              {toCoin && <CoinLogo logo={toCoin.logo} color={toCoin.color} size={26} />}
              <Text style={[styles.tokenSymbolText, { color: colors.foreground }]}>{toSymbol}</Text>
              <Feather name="chevron-down" size={13} color={colors.mutedForeground} />
            </TouchableOpacity>
            <Text style={[styles.bigReceiveText, { color: numAmount > 0 ? "#0ECB81" : colors.mutedForeground }]}>
              {numAmount > 0 ? toAmount.toFixed(toAmount > 1 ? 4 : 6) : "0"}
            </Text>
          </View>
          {numAmount > 0 && (
            <Text style={[styles.usdHint, { color: colors.mutedForeground }]}>
              ≈ ${usdValue.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </Text>
          )}
        </View>

        {/* ── Rate pill ── */}
        <View style={{ alignItems: "center", marginVertical: 6 }}>
          <View style={[styles.rateBadge, { backgroundColor: colors.secondary }]}>
            <View style={[styles.rateLiveDot, { backgroundColor: connected ? "#0ECB81" : "#888" }]} />
            <Text style={[styles.rateText, { color: colors.foreground }]}>
              {numAmount > 0
                ? `1 ${fromSymbol} = ${rate.toFixed(fromSymbol === "USDT" || fromSymbol === "USDC" ? 6 : 4)} ${toSymbol}`
                : connected ? "Live rates · 0.1% fee" : "Connecting to price feed..."
              }
            </Text>
          </View>
        </View>

        {/* ── Details card ── */}
        {numAmount > 0 && (
          <View style={[styles.detailCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            {[
              { label: "Min. Received", value: `${minReceived.toFixed(6)} ${toSymbol}` },
              { label: "Slippage Tolerance", value: `${slippage}%` },
              { label: "Trading Fee", value: `$${fee.toFixed(4)} (0.1%)` },
              { label: "Price Impact", value: "<0.01%", positive: true },
              { label: "Route", value: `${fromSymbol} → USDT → ${toSymbol}` },
            ].map((d, i) => (
              <View key={d.label} style={[styles.detailRow, { borderTopColor: colors.border, borderTopWidth: i === 0 ? 0 : StyleSheet.hairlineWidth }]}>
                <Text style={[styles.detailLabel, { color: colors.mutedForeground }]}>{d.label}</Text>
                <Text style={[styles.detailValue, { color: d.positive ? "#0ECB81" : colors.foreground }]}>{d.value}</Text>
              </View>
            ))}
          </View>
        )}

        {/* ── Swap button ── */}
        <TouchableOpacity
          style={[styles.swapBtn, {
            backgroundColor: numAmount > 0 ? colors.primary : colors.secondary,
            opacity: swapping ? 0.7 : 1,
          }]}
          onPress={handleSwap}
          disabled={numAmount <= 0 || swapping}
          activeOpacity={0.85}
        >
          {swapping ? (
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <Feather name="loader" size={16} color={colors.primaryForeground} />
              <Text style={[styles.swapBtnText, { color: colors.primaryForeground }]}>Swapping...</Text>
            </View>
          ) : (
            <Text style={[styles.swapBtnText, { color: numAmount > 0 ? colors.primaryForeground : colors.mutedForeground }]}>
              {numAmount > 0 ? `Swap ${fromSymbol} → ${toSymbol}` : "Enter an amount"}
            </Text>
          )}
        </TouchableOpacity>

        {/* ── Recent Swaps ── */}
        {history.length > 0 && (
          <View style={{ marginTop: 20, gap: 10 }}>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
              <Text style={{ fontSize: 14, fontFamily: "Inter_700Bold", color: colors.foreground }}>Recent Swaps</Text>
              <Text style={{ fontSize: 11, fontFamily: "Inter_400Regular", color: colors.mutedForeground }}>
                {history.length} total
              </Text>
            </View>

            <View style={[styles.historyCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
              {pagedHistory.map((rec, i) => {
                const d = new Date(rec.timestamp);
                const dateStr = d.toLocaleDateString("en-IN", { day: "2-digit", month: "short" });
                const timeStr = d.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true });
                return (
                  <View key={rec.id} style={[styles.historyRow, {
                    borderTopWidth: i === 0 ? 0 : StyleSheet.hairlineWidth,
                    borderTopColor: colors.border,
                  }]}>
                    <View style={[styles.historyIconWrap, { backgroundColor: "#0ECB8115" }]}>
                      <Feather name="repeat" size={14} color="#0ECB81" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                        <Text style={{ fontSize: 14, fontFamily: "Inter_700Bold", color: colors.foreground }}>
                          {rec.fromSymbol}
                        </Text>
                        <Feather name="arrow-right" size={12} color={colors.mutedForeground} />
                        <Text style={{ fontSize: 14, fontFamily: "Inter_700Bold", color: colors.foreground }}>
                          {rec.toSymbol}
                        </Text>
                      </View>
                      <Text style={{ fontSize: 11, fontFamily: "Inter_400Regular", color: colors.mutedForeground, marginTop: 2 }}>
                        {dateStr} · {timeStr}
                      </Text>
                    </View>
                    <View style={{ alignItems: "flex-end", gap: 3 }}>
                      <Text style={{ fontSize: 13, fontFamily: "Inter_700Bold", color: "#0ECB81" }}>
                        +{rec.toAmount.toFixed(rec.toAmount > 1 ? 4 : 6)} {rec.toSymbol}
                      </Text>
                      <Text style={{ fontSize: 11, fontFamily: "Inter_400Regular", color: colors.mutedForeground }}>
                        −{rec.fromAmount.toFixed(rec.fromAmount > 1 ? 4 : 6)} {rec.fromSymbol}
                      </Text>
                    </View>
                  </View>
                );
              })}
            </View>

            {/* Pagination */}
            {totalPages > 1 && (
              <View style={styles.pagination}>
                <TouchableOpacity
                  onPress={() => setPage(p => Math.max(0, p - 1))}
                  disabled={page === 0}
                  style={[styles.pageBtn, { backgroundColor: colors.secondary, opacity: page === 0 ? 0.4 : 1 }]}
                >
                  <Feather name="chevron-left" size={16} color={colors.foreground} />
                </TouchableOpacity>

                {Array.from({ length: totalPages }).map((_, i) => (
                  <TouchableOpacity
                    key={i}
                    onPress={() => setPage(i)}
                    style={[styles.pageNumBtn, {
                      backgroundColor: page === i ? colors.primary : colors.secondary,
                    }]}
                  >
                    <Text style={{ fontSize: 12, fontFamily: "Inter_600SemiBold",
                      color: page === i ? colors.primaryForeground : colors.mutedForeground }}>
                      {i + 1}
                    </Text>
                  </TouchableOpacity>
                ))}

                <TouchableOpacity
                  onPress={() => setPage(p => Math.min(totalPages - 1, p + 1))}
                  disabled={page === totalPages - 1}
                  style={[styles.pageBtn, { backgroundColor: colors.secondary, opacity: page === totalPages - 1 ? 0.4 : 1 }]}
                >
                  <Feather name="chevron-right" size={16} color={colors.foreground} />
                </TouchableOpacity>
              </View>
            )}
          </View>
        )}
      </ScrollView>

      {/* ── Slippage modal ── */}
      <Modal visible={showSlippage} transparent animationType="fade" onRequestClose={() => setShowSlippage(false)}>
        <TouchableOpacity style={{ flex: 1, backgroundColor: "#00000070" }} activeOpacity={1} onPress={() => setShowSlippage(false)}>
          <View style={{ position: "absolute", bottom: 0, left: 0, right: 0,
            backgroundColor: colors.card, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, gap: 16 }}>
            <View style={{ alignItems: "center" }}>
              <View style={{ width: 36, height: 4, borderRadius: 2, backgroundColor: colors.border }} />
            </View>
            <Text style={{ fontSize: 16, fontFamily: "Inter_700Bold", color: colors.foreground }}>Slippage Tolerance</Text>
            <Text style={{ fontSize: 13, fontFamily: "Inter_400Regular", color: colors.mutedForeground, lineHeight: 20 }}>
              Your transaction will revert if the price changes unfavorably by more than this percentage.
            </Text>
            <View style={{ flexDirection: "row", gap: 10 }}>
              {["0.1", "0.5", "1.0"].map(s => (
                <TouchableOpacity key={s} onPress={() => { setSlippage(s); setShowSlippage(false); }}
                  style={{ flex: 1, paddingVertical: 14, borderRadius: 12, alignItems: "center",
                    backgroundColor: slippage === s ? colors.primary : colors.secondary,
                    borderWidth: 1, borderColor: slippage === s ? colors.primary : colors.border }}>
                  <Text style={{ fontSize: 15, fontFamily: "Inter_700Bold",
                    color: slippage === s ? colors.primaryForeground : colors.foreground }}>{s}%</Text>
                  <Text style={{ fontSize: 10, fontFamily: "Inter_400Regular",
                    color: slippage === s ? colors.primaryForeground + "99" : colors.mutedForeground, marginTop: 2 }}>
                    {s === "0.1" ? "Strict" : s === "0.5" ? "Recommended" : "Relaxed"}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </TouchableOpacity>
      </Modal>

      <CoinPickerModal
        visible={showFromPicker}
        onClose={() => setShowFromPicker(false)}
        onSelect={s => { setFromSymbol(s); setShowFromPicker(false); setAmount(""); }}
        exclude={toSymbol}
        title="Pay with"
      />
      <CoinPickerModal
        visible={showToPicker}
        onClose={() => setShowToPicker(false)}
        onSelect={s => { setToSymbol(s); setShowToPicker(false); }}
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

  const filtered = SWAPPABLE.filter(s => s !== exclude && s.toLowerCase().includes(search.toLowerCase()));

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
        <View style={[styles.pickerSearch, { backgroundColor: colors.secondary, borderColor: colors.border }]}>
          <Feather name="search" size={14} color={colors.mutedForeground} />
          <TextInput
            style={[styles.pickerSearchInput, { color: colors.foreground }]}
            placeholder="Search token..."
            placeholderTextColor={colors.mutedForeground}
            value={search}
            onChangeText={setSearch}
            autoFocus
          />
          {search.length > 0 && (
            <TouchableOpacity onPress={() => setSearch("")}>
              <Feather name="x" size={14} color={colors.mutedForeground} />
            </TouchableOpacity>
          )}
        </View>
        <ScrollView showsVerticalScrollIndicator={false}>
          {filtered.map(sym => {
            const coin = MARKET_DATA.find(c => c.symbol === sym);
            const liveP = getPrice(sym);
            const ticker = getTicker(sym);
            const price = liveP > 0 ? liveP : (COIN_PRICES[sym] ?? 1);
            const change24h = ticker ? ticker.change24h : (coin?.change24h ?? 0);
            return (
              <TouchableOpacity key={sym} style={[styles.pickerItem, { borderBottomColor: colors.border }]}
                onPress={() => { onSelect(sym); setSearch(""); }} activeOpacity={0.7}>
                {coin ? <CoinLogo logo={coin.logo} color={coin.color} size={42} /> : <View style={{ width: 42 }} />}
                <View style={{ flex: 1 }}>
                  <Text style={[styles.pickerItemSymbol, { color: colors.foreground }]}>{sym}</Text>
                  <Text style={[styles.pickerItemName, { color: colors.mutedForeground }]}>{coin?.name ?? sym}</Text>
                </View>
                <View style={{ alignItems: "flex-end" }}>
                  <Text style={[styles.pickerItemPrice, { color: colors.foreground }]}>${formatPrice(price)}</Text>
                  <Text style={[styles.pickerItemChange, { color: change24h >= 0 ? "#0ECB81" : "#F6465D" }]}>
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
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 20, paddingBottom: 14 },
  title: { fontSize: 24, fontFamily: "Inter_700Bold" },
  headerRight: { flexDirection: "row", alignItems: "center", gap: 8 },
  feeBadge: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 20 },
  iconBtn: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  swapCard: { padding: 18, borderRadius: 20, gap: 12 },
  cardLabelRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  cardLabel: { fontSize: 12, fontFamily: "Inter_600SemiBold", letterSpacing: 0.5, textTransform: "uppercase" },
  tokenAmountRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  tokenPill: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 12, paddingVertical: 9, borderRadius: 24 },
  tokenSymbolText: { fontSize: 16, fontFamily: "Inter_700Bold" },
  bigAmountInput: { flex: 1, fontSize: 30, fontFamily: "Inter_700Bold", marginLeft: 8 },
  bigReceiveText: { flex: 1, fontSize: 30, fontFamily: "Inter_700Bold", textAlign: "right" },
  balanceFooter: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  balanceHint: { fontSize: 12, fontFamily: "Inter_400Regular" },
  pctBtns: { flexDirection: "row", gap: 6 },
  pctBtn: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: 8 },
  pctBtnText: { fontSize: 11, fontFamily: "Inter_700Bold" },
  usdHint: { fontSize: 12, fontFamily: "Inter_400Regular" },
  flipRow: { flexDirection: "row", alignItems: "center", paddingHorizontal: 6, marginVertical: 4 },
  flipLine: { flex: 1, height: 1 },
  flipBtn: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", marginHorizontal: 12 },
  rateBadge: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 16, paddingVertical: 8, borderRadius: 24 },
  rateLiveDot: { width: 6, height: 6, borderRadius: 3 },
  rateText: { fontSize: 12, fontFamily: "Inter_600SemiBold" },
  detailCard: { borderRadius: 18, overflow: "hidden", borderWidth: StyleSheet.hairlineWidth },
  detailRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 16, paddingVertical: 11 },
  detailLabel: { fontSize: 12, fontFamily: "Inter_400Regular" },
  detailValue: { fontSize: 12, fontFamily: "Inter_600SemiBold" },
  swapBtn: { padding: 18, borderRadius: 18, alignItems: "center", marginTop: 4 },
  swapBtnText: { fontSize: 16, fontFamily: "Inter_700Bold" },
  historyCard: { borderRadius: 18, overflow: "hidden", borderWidth: StyleSheet.hairlineWidth },
  historyRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 14 },
  historyIconWrap: { width: 38, height: 38, borderRadius: 19, alignItems: "center", justifyContent: "center" },
  pagination: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingTop: 4 },
  pageBtn: { width: 36, height: 36, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  pageNumBtn: { minWidth: 36, height: 36, borderRadius: 10, alignItems: "center", justifyContent: "center", paddingHorizontal: 10 },
  pickerWrapper: { flex: 1 },
  pickerHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: 16, borderBottomWidth: StyleSheet.hairlineWidth },
  pickerTitle: { fontSize: 16, fontFamily: "Inter_700Bold" },
  pickerSearch: { flexDirection: "row", alignItems: "center", gap: 8, margin: 16, padding: 12, borderRadius: 14, borderWidth: StyleSheet.hairlineWidth },
  pickerSearchInput: { flex: 1, fontSize: 14, fontFamily: "Inter_400Regular" },
  pickerItem: { flexDirection: "row", alignItems: "center", gap: 14, paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth },
  pickerItemSymbol: { fontSize: 15, fontFamily: "Inter_700Bold" },
  pickerItemName: { fontSize: 12, fontFamily: "Inter_400Regular" },
  pickerItemPrice: { fontSize: 14, fontFamily: "Inter_600SemiBold" },
  pickerItemChange: { fontSize: 11, fontFamily: "Inter_500Medium" },
});
