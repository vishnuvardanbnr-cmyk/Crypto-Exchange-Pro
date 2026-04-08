import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useLocalSearchParams } from "expo-router";
import React, { useState } from "react";
import {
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
import { useWallet, COIN_PRICES } from "@/context/WalletContext";
import { MARKET_DATA, MarketCoin, formatPrice, generateOrderBook } from "@/data/marketData";
import PriceChart from "@/components/PriceChart";

const PAIRS = ["BTC/USDT", "ETH/USDT", "BNB/USDT", "SOL/USDT", "ADA/USDT", "AVAX/USDT"];
const TIME_FRAMES = ["1H", "4H", "1D", "1W", "1M"];

export default function TradeScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ symbol?: string }>();
  const { cexBalances, buyCoin, sellCoin } = useWallet();
  const topPad = Platform.OS === "web" ? 67 : insets.top;

  const initialSymbol = params.symbol ?? "BTC";
  const [selectedPair, setSelectedPair] = useState(`${initialSymbol}/USDT`);
  const [timeFrame, setTimeFrame] = useState("1D");
  const [side, setSide] = useState<"Buy" | "Sell">("Buy");
  const [orderType, setOrderType] = useState<"Limit" | "Market">("Market");
  const [amount, setAmount] = useState("");
  const [price, setPrice] = useState("");
  const [tab, setTab] = useState<"chart" | "orderbook">("chart");

  const baseSymbol = selectedPair.split("/")[0];
  const coin = MARKET_DATA.find((c) => c.symbol === baseSymbol) ?? MARKET_DATA[0];
  const marketPrice = coin.price;
  const orderBook = generateOrderBook(marketPrice);
  const isPositive = coin.change24h >= 0;
  const usdt = cexBalances.find((c) => c.symbol === "USDT");
  const baseCoin = cexBalances.find((c) => c.symbol === baseSymbol);

  const numAmount = parseFloat(amount) || 0;
  const execPrice = orderType === "Market" ? marketPrice : parseFloat(price) || marketPrice;
  const usdTotal = numAmount * execPrice;

  const handleTrade = () => {
    if (numAmount <= 0) {
      Alert.alert("Invalid Amount", "Please enter an amount.");
      return;
    }
    if (side === "Buy") {
      if (!usdt || usdt.balance < usdTotal) {
        Alert.alert("Insufficient USDT", `Need $${usdTotal.toFixed(2)} USDT.`);
        return;
      }
      buyCoin(baseSymbol, usdTotal);
    } else {
      if (!baseCoin || baseCoin.balance < numAmount) {
        Alert.alert(`Insufficient ${baseSymbol}`, `Need ${numAmount} ${baseSymbol}.`);
        return;
      }
      sellCoin(baseSymbol, usdTotal);
    }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    Alert.alert("Order Filled", `${side} ${numAmount} ${baseSymbol} @ $${formatPrice(execPrice)}`);
    setAmount("");
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: topPad, backgroundColor: colors.background, borderBottomColor: colors.border }]}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.pairsScroll}>
          {PAIRS.map((pair) => (
            <TouchableOpacity
              key={pair}
              onPress={() => setSelectedPair(pair)}
              style={[styles.pairChip, { borderBottomColor: selectedPair === pair ? colors.primary : "transparent" }]}
            >
              <Text style={[styles.pairText, { color: selectedPair === pair ? colors.primary : colors.mutedForeground }]}>{pair}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 100 }} showsVerticalScrollIndicator={false}>
        <View style={[styles.priceBar, { borderBottomColor: colors.border }]}>
          <View>
            <Text style={[styles.bigPrice, { color: isPositive ? colors.success : colors.destructive }]}>
              ${formatPrice(marketPrice)}
            </Text>
            <Text style={[styles.priceChange, { color: isPositive ? colors.success : colors.destructive }]}>
              {isPositive ? "+" : ""}{coin.change24h.toFixed(2)}% (24h)
            </Text>
          </View>
          <View style={styles.priceStats}>
            <View style={styles.statItem}>
              <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>High</Text>
              <Text style={[styles.statValue, { color: colors.foreground }]}>${formatPrice(coin.high24h)}</Text>
            </View>
            <View style={styles.statItem}>
              <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>Low</Text>
              <Text style={[styles.statValue, { color: colors.foreground }]}>${formatPrice(coin.low24h)}</Text>
            </View>
          </View>
        </View>

        <View style={styles.tabRow}>
          {(["chart", "orderbook"] as const).map((t) => (
            <TouchableOpacity key={t} onPress={() => setTab(t)} style={[styles.tabBtn, { borderBottomColor: tab === t ? colors.primary : "transparent" }]}>
              <Text style={[styles.tabBtnText, { color: tab === t ? colors.primary : colors.mutedForeground }]}>
                {t === "chart" ? "Chart" : "Order Book"}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {tab === "chart" ? (
          <>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.timeFrameScroll}>
              {TIME_FRAMES.map((tf) => (
                <TouchableOpacity key={tf} onPress={() => setTimeFrame(tf)} style={[styles.tfChip, { backgroundColor: timeFrame === tf ? colors.primary : colors.secondary }]}>
                  <Text style={[styles.tfText, { color: timeFrame === tf ? colors.primaryForeground : colors.mutedForeground }]}>{tf}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
            <PriceChart basePrice={marketPrice} positive={isPositive} height={160} showGradient />
          </>
        ) : (
          <View style={[styles.orderBook, { backgroundColor: colors.background }]}>
            <View style={styles.obHeader}>
              <Text style={[styles.obHeaderText, { color: colors.mutedForeground }]}>Price (USDT)</Text>
              <Text style={[styles.obHeaderText, { color: colors.mutedForeground }]}>Amount ({baseSymbol})</Text>
              <Text style={[styles.obHeaderText, { color: colors.mutedForeground }]}>Total</Text>
            </View>
            {orderBook.asks.slice(0, 8).reverse().map((a, i) => (
              <View key={i} style={styles.obRow}>
                <Text style={[styles.obPrice, { color: colors.destructive }]}>{formatPrice(a.price)}</Text>
                <Text style={[styles.obAmount, { color: colors.foreground }]}>{a.amount.toFixed(4)}</Text>
                <Text style={[styles.obTotal, { color: colors.mutedForeground }]}>{a.total.toFixed(4)}</Text>
              </View>
            ))}
            <View style={[styles.midPrice, { backgroundColor: colors.secondary }]}>
              <Text style={[styles.midPriceText, { color: isPositive ? colors.success : colors.destructive }]}>${formatPrice(marketPrice)}</Text>
              <Feather name={isPositive ? "arrow-up" : "arrow-down"} size={14} color={isPositive ? colors.success : colors.destructive} />
            </View>
            {orderBook.bids.slice(0, 8).map((b, i) => (
              <View key={i} style={styles.obRow}>
                <Text style={[styles.obPrice, { color: colors.success }]}>{formatPrice(b.price)}</Text>
                <Text style={[styles.obAmount, { color: colors.foreground }]}>{b.amount.toFixed(4)}</Text>
                <Text style={[styles.obTotal, { color: colors.mutedForeground }]}>{b.total.toFixed(4)}</Text>
              </View>
            ))}
          </View>
        )}

        <View style={[styles.tradePanel, { backgroundColor: colors.card, margin: 16, borderRadius: 16 }]}>
          <View style={styles.sideRow}>
            {(["Buy", "Sell"] as const).map((s) => (
              <TouchableOpacity
                key={s}
                onPress={() => setSide(s)}
                style={[styles.sideBtn, { backgroundColor: side === s ? (s === "Buy" ? colors.success : colors.destructive) : colors.secondary }]}
              >
                <Text style={[styles.sideBtnText, { color: side === s ? "#fff" : colors.mutedForeground }]}>{s}</Text>
              </TouchableOpacity>
            ))}
          </View>
          <View style={styles.orderTypeRow}>
            {(["Market", "Limit"] as const).map((ot) => (
              <TouchableOpacity
                key={ot}
                onPress={() => setOrderType(ot)}
                style={[styles.orderTypeBtn, { borderBottomColor: orderType === ot ? colors.primary : "transparent" }]}
              >
                <Text style={[styles.orderTypeText, { color: orderType === ot ? colors.primary : colors.mutedForeground }]}>{ot}</Text>
              </TouchableOpacity>
            ))}
          </View>

          {orderType === "Limit" && (
            <View style={[styles.inputGroup, { borderColor: colors.border }]}>
              <Text style={[styles.inputLabel, { color: colors.mutedForeground }]}>Price (USDT)</Text>
              <TextInput
                style={[styles.tradeInput, { color: colors.foreground }]}
                placeholder={formatPrice(marketPrice)}
                placeholderTextColor={colors.mutedForeground}
                value={price}
                onChangeText={setPrice}
                keyboardType="decimal-pad"
              />
            </View>
          )}

          <View style={[styles.inputGroup, { borderColor: colors.border }]}>
            <Text style={[styles.inputLabel, { color: colors.mutedForeground }]}>Amount ({baseSymbol})</Text>
            <TextInput
              style={[styles.tradeInput, { color: colors.foreground }]}
              placeholder="0.00"
              placeholderTextColor={colors.mutedForeground}
              value={amount}
              onChangeText={setAmount}
              keyboardType="decimal-pad"
            />
          </View>

          <View style={styles.quickAmounts}>
            {["25%", "50%", "75%", "100%"].map((pct) => (
              <TouchableOpacity
                key={pct}
                style={[styles.pctBtn, { backgroundColor: colors.secondary }]}
                onPress={() => {
                  const avail = side === "Buy" ? (usdt?.balance ?? 0) / execPrice : (baseCoin?.balance ?? 0);
                  setAmount((avail * parseInt(pct) / 100).toFixed(6));
                }}
              >
                <Text style={[styles.pctText, { color: colors.mutedForeground }]}>{pct}</Text>
              </TouchableOpacity>
            ))}
          </View>

          {numAmount > 0 && (
            <View style={[styles.totalRow, { borderTopColor: colors.border }]}>
              <Text style={[styles.totalLabel, { color: colors.mutedForeground }]}>Total</Text>
              <Text style={[styles.totalValue, { color: colors.foreground }]}>${usdTotal.toFixed(2)} USDT</Text>
            </View>
          )}

          <View style={styles.balanceRow}>
            <Text style={[styles.balanceText, { color: colors.mutedForeground }]}>
              USDT Avail: ${(usdt?.balance ?? 0).toFixed(2)}
            </Text>
            <Text style={[styles.balanceText, { color: colors.mutedForeground }]}>
              {baseSymbol}: {(baseCoin?.balance ?? 0).toFixed(6)}
            </Text>
          </View>

          <TouchableOpacity
            style={[styles.tradeBtn, { backgroundColor: side === "Buy" ? colors.success : colors.destructive }]}
            onPress={handleTrade}
            activeOpacity={0.85}
          >
            <Text style={styles.tradeBtnText}>{side} {baseSymbol}</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: { borderBottomWidth: StyleSheet.hairlineWidth },
  pairsScroll: { paddingHorizontal: 12, paddingVertical: 8, gap: 4 },
  pairChip: { paddingHorizontal: 12, paddingVertical: 8, borderBottomWidth: 2, marginHorizontal: 2 },
  pairText: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
  priceBar: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth },
  bigPrice: { fontSize: 26, fontFamily: "Inter_700Bold" },
  priceChange: { fontSize: 13, fontFamily: "Inter_500Medium" },
  priceStats: { alignItems: "flex-end", gap: 4 },
  statItem: { flexDirection: "row", gap: 6, alignItems: "center" },
  statLabel: { fontSize: 11, fontFamily: "Inter_400Regular" },
  statValue: { fontSize: 12, fontFamily: "Inter_500Medium" },
  tabRow: { flexDirection: "row", paddingHorizontal: 16, gap: 20, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: "#2B2F36" },
  tabBtn: { paddingVertical: 10, borderBottomWidth: 2 },
  tabBtnText: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
  timeFrameScroll: { paddingHorizontal: 16, paddingVertical: 10, gap: 8 },
  tfChip: { paddingHorizontal: 14, paddingVertical: 5, borderRadius: 6 },
  tfText: { fontSize: 12, fontFamily: "Inter_600SemiBold" },
  orderBook: { paddingHorizontal: 16 },
  obHeader: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: "#2B2F36" },
  obHeaderText: { fontSize: 11, fontFamily: "Inter_500Medium" },
  obRow: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 3 },
  obPrice: { flex: 1, fontSize: 12, fontFamily: "Inter_500Medium" },
  obAmount: { flex: 1, fontSize: 12, fontFamily: "Inter_400Regular", textAlign: "center" },
  obTotal: { flex: 1, fontSize: 12, fontFamily: "Inter_400Regular", textAlign: "right" },
  midPrice: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingVertical: 8, borderRadius: 6, marginVertical: 4 },
  midPriceText: { fontSize: 15, fontFamily: "Inter_700Bold" },
  tradePanel: { padding: 16, gap: 12 },
  sideRow: { flexDirection: "row", gap: 8 },
  sideBtn: { flex: 1, padding: 12, borderRadius: 8, alignItems: "center" },
  sideBtnText: { fontSize: 15, fontFamily: "Inter_700Bold" },
  orderTypeRow: { flexDirection: "row", gap: 16 },
  orderTypeBtn: { paddingBottom: 6, borderBottomWidth: 2 },
  orderTypeText: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
  inputGroup: { borderWidth: 1, borderRadius: 8, padding: 12 },
  inputLabel: { fontSize: 11, fontFamily: "Inter_400Regular", marginBottom: 4 },
  tradeInput: { fontSize: 18, fontFamily: "Inter_600SemiBold" },
  quickAmounts: { flexDirection: "row", gap: 8 },
  pctBtn: { flex: 1, padding: 8, borderRadius: 6, alignItems: "center" },
  pctText: { fontSize: 12, fontFamily: "Inter_500Medium" },
  totalRow: { flexDirection: "row", justifyContent: "space-between", paddingTop: 10, borderTopWidth: StyleSheet.hairlineWidth },
  totalLabel: { fontSize: 13, fontFamily: "Inter_400Regular" },
  totalValue: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
  balanceRow: { flexDirection: "row", justifyContent: "space-between" },
  balanceText: { fontSize: 11, fontFamily: "Inter_400Regular" },
  tradeBtn: { padding: 16, borderRadius: 10, alignItems: "center" },
  tradeBtnText: { fontSize: 16, fontFamily: "Inter_700Bold", color: "#fff" },
});
