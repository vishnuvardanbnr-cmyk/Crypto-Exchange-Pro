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
import { MARKET_DATA, formatPrice, generateOrderBook } from "@/data/marketData";
import PriceChart from "@/components/PriceChart";
import CoinLogo from "@/components/CoinLogo";

const PAIRS = [
  { label: "BTC/USDT", base: "BTC" },
  { label: "ETH/USDT", base: "ETH" },
  { label: "BNB/USDT", base: "BNB" },
  { label: "SOL/USDT", base: "SOL" },
  { label: "XRP/USDT", base: "XRP" },
  { label: "NEAR/USDT", base: "NEAR" },
  { label: "ARB/USDT", base: "ARB" },
  { label: "SUI/USDT", base: "SUI" },
];
const TIME_FRAMES = ["15m", "1H", "4H", "1D", "1W"];

export default function TradeScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ symbol?: string }>();
  const { cexBalances, buyCoin, sellCoin } = useWallet();
  const topPad = Platform.OS === "web" ? 67 : insets.top;

  const initialBase = params.symbol ?? "BTC";
  const [selectedBase, setSelectedBase] = useState(initialBase);
  const [timeFrame, setTimeFrame] = useState("1D");
  const [side, setSide] = useState<"Buy" | "Sell">("Buy");
  const [orderType, setOrderType] = useState<"Market" | "Limit" | "Stop">("Market");
  const [amount, setAmount] = useState("");
  const [limitPrice, setLimitPrice] = useState("");
  const [chartTab, setChartTab] = useState<"chart" | "book" | "info">("chart");

  const coin = MARKET_DATA.find((c) => c.symbol === selectedBase) ?? MARKET_DATA[0];
  const marketPrice = coin.price;
  const orderBook = generateOrderBook(marketPrice);
  const isPositive = coin.change24h >= 0;
  const usdt = cexBalances.find((c) => c.symbol === "USDT");
  const baseCoin = cexBalances.find((c) => c.symbol === selectedBase);

  const numAmount = parseFloat(amount) || 0;
  const execPrice = orderType === "Market" ? marketPrice : parseFloat(limitPrice) || marketPrice;
  const usdTotal = numAmount * execPrice;
  const fee = usdTotal * 0.001;

  const handleTrade = () => {
    if (numAmount <= 0) { Alert.alert("Enter Amount"); return; }
    if (side === "Buy") {
      if (!usdt || usdt.balance < usdTotal + fee) { Alert.alert("Insufficient USDT", `Need $${(usdTotal + fee).toFixed(2)} USDT.`); return; }
      buyCoin(selectedBase, usdTotal);
    } else {
      if (!baseCoin || baseCoin.balance < numAmount) { Alert.alert(`Insufficient ${selectedBase}`); return; }
      sellCoin(selectedBase, usdTotal);
    }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    Alert.alert("Order Filled", `${side} ${numAmount} ${selectedBase} at $${formatPrice(execPrice)}`);
    setAmount("");
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      {/* Pairs scroll */}
      <View style={[styles.pairsBar, { paddingTop: topPad, backgroundColor: colors.background, borderBottomColor: colors.border }]}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.pairsScroll}>
          {PAIRS.map((p) => (
            <TouchableOpacity
              key={p.base}
              onPress={() => setSelectedBase(p.base)}
              style={[styles.pairBtn, { borderBottomColor: selectedBase === p.base ? colors.primary : "transparent" }]}
            >
              <Text style={[styles.pairText, { color: selectedBase === p.base ? colors.primary : colors.mutedForeground }]}>{p.label}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 100 }} showsVerticalScrollIndicator={false}>
        {/* Price header */}
        <View style={[styles.priceHeader, { borderBottomColor: colors.border }]}>
          <View style={styles.priceHeaderLeft}>
            <CoinLogo logo={coin.logo} color={coin.color} size={32} />
            <View>
              <Text style={[styles.pricePair, { color: colors.foreground }]}>{selectedBase}/USDT</Text>
              <Text style={[styles.priceExchange, { color: colors.mutedForeground }]}>Spot · Maker 0.10%</Text>
            </View>
          </View>
          <View style={{ alignItems: "flex-end" }}>
            <Text style={[styles.bigPrice, { color: isPositive ? colors.success : colors.destructive }]}>
              ${formatPrice(marketPrice)}
            </Text>
            <View style={[styles.changeTag, { backgroundColor: isPositive ? colors.success + "18" : colors.destructive + "18" }]}>
              <Feather name={isPositive ? "arrow-up-right" : "arrow-down-right"} size={11} color={isPositive ? colors.success : colors.destructive} />
              <Text style={[styles.changeTagText, { color: isPositive ? colors.success : colors.destructive }]}>
                {isPositive ? "+" : ""}{coin.change24h.toFixed(2)}%
              </Text>
            </View>
          </View>
        </View>

        {/* 24h stats */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={[styles.statsScroll, { borderBottomColor: colors.border }]}>
          {[
            { label: "24h High", value: `$${formatPrice(coin.high24h)}`, color: colors.success },
            { label: "24h Low", value: `$${formatPrice(coin.low24h)}`, color: colors.destructive },
            { label: "24h Vol", value: `${(coin.volume24h / coin.price / 1e6).toFixed(2)}M ${selectedBase}`, color: colors.foreground },
            { label: "24h Val", value: `$${(coin.volume24h / 1e9).toFixed(2)}B`, color: colors.foreground },
          ].map((s) => (
            <View key={s.label} style={styles.statBlock}>
              <Text style={[styles.statBlockLabel, { color: colors.mutedForeground }]}>{s.label}</Text>
              <Text style={[styles.statBlockValue, { color: s.color }]}>{s.value}</Text>
            </View>
          ))}
        </ScrollView>

        {/* Chart tab switcher */}
        <View style={[styles.tabBar, { borderBottomColor: colors.border }]}>
          {(["chart", "book", "info"] as const).map((t) => (
            <TouchableOpacity key={t} onPress={() => setChartTab(t)} style={[styles.tabBarBtn, { borderBottomColor: chartTab === t ? colors.primary : "transparent" }]}>
              <Text style={[styles.tabBarText, { color: chartTab === t ? colors.primary : colors.mutedForeground }]}>
                {t === "chart" ? "Chart" : t === "book" ? "Order Book" : "Info"}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {chartTab === "chart" ? (
          <>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tfScroll}>
              {TIME_FRAMES.map((tf) => (
                <TouchableOpacity
                  key={tf}
                  onPress={() => setTimeFrame(tf)}
                  style={[styles.tfBtn, { backgroundColor: timeFrame === tf ? colors.primary : colors.secondary }]}
                >
                  <Text style={[styles.tfText, { color: timeFrame === tf ? colors.primaryForeground : colors.mutedForeground }]}>{tf}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
            <PriceChart basePrice={marketPrice} positive={isPositive} height={180} showGradient />
          </>
        ) : chartTab === "book" ? (
          <View style={styles.orderBook}>
            <View style={[styles.obColHeader, { borderBottomColor: colors.border }]}>
              <Text style={[styles.obColText, { color: colors.mutedForeground }]}>Price (USDT)</Text>
              <Text style={[styles.obColText, { color: colors.mutedForeground, textAlign: "center" }]}>Amount ({selectedBase})</Text>
              <Text style={[styles.obColText, { color: colors.mutedForeground, textAlign: "right" }]}>Total</Text>
            </View>
            {orderBook.asks.slice(0, 7).reverse().map((a, i) => (
              <View key={`a${i}`} style={styles.obRow}>
                <View style={[styles.obDepth, { width: `${Math.min(a.total / orderBook.asks[6].total * 100, 100)}%`, backgroundColor: colors.destructive + "18", left: 0 }]} />
                <Text style={[styles.obPrice, { color: colors.destructive }]}>{formatPrice(a.price)}</Text>
                <Text style={[styles.obAmt, { color: colors.foreground }]}>{a.amount.toFixed(4)}</Text>
                <Text style={[styles.obTotal, { color: colors.mutedForeground }]}>{a.total.toFixed(3)}</Text>
              </View>
            ))}
            <View style={[styles.obMid, { backgroundColor: colors.secondary }]}>
              <Text style={[styles.obMidPrice, { color: isPositive ? colors.success : colors.destructive }]}>${formatPrice(marketPrice)}</Text>
              <Feather name={isPositive ? "arrow-up" : "arrow-down"} size={13} color={isPositive ? colors.success : colors.destructive} />
              <Text style={[styles.obMidLabel, { color: colors.mutedForeground }]}>Mark Price</Text>
            </View>
            {orderBook.bids.slice(0, 7).map((b, i) => (
              <View key={`b${i}`} style={styles.obRow}>
                <View style={[styles.obDepth, { width: `${Math.min(b.total / orderBook.bids[6].total * 100, 100)}%`, backgroundColor: colors.success + "18", left: 0 }]} />
                <Text style={[styles.obPrice, { color: colors.success }]}>{formatPrice(b.price)}</Text>
                <Text style={[styles.obAmt, { color: colors.foreground }]}>{b.amount.toFixed(4)}</Text>
                <Text style={[styles.obTotal, { color: colors.mutedForeground }]}>{b.total.toFixed(3)}</Text>
              </View>
            ))}
          </View>
        ) : (
          <View style={{ padding: 16, gap: 10 }}>
            {[
              { label: "Coin", value: coin.name },
              { label: "Symbol", value: coin.symbol },
              { label: "Market Cap", value: `$${(coin.marketCap / 1e9).toFixed(2)}B` },
              { label: "Circulating Supply", value: `${(coin.marketCap / coin.price / 1e6).toFixed(2)}M` },
              { label: "24h Volume", value: `$${(coin.volume24h / 1e9).toFixed(2)}B` },
              { label: "All-Time High", value: `$${formatPrice(coin.price * 1.42)}` },
            ].map((item) => (
              <View key={item.label} style={[styles.infoRow, { borderBottomColor: colors.border }]}>
                <Text style={[styles.infoLabel, { color: colors.mutedForeground }]}>{item.label}</Text>
                <Text style={[styles.infoValue, { color: colors.foreground }]}>{item.value}</Text>
              </View>
            ))}
          </View>
        )}

        {/* Trade panel */}
        <View style={[styles.tradePanel, { backgroundColor: colors.card, margin: 12, borderRadius: 18 }]}>
          <View style={styles.sideBtns}>
            {(["Buy", "Sell"] as const).map((s) => (
              <TouchableOpacity
                key={s}
                onPress={() => setSide(s)}
                style={[styles.sideBtn, { backgroundColor: side === s ? (s === "Buy" ? colors.success : colors.destructive) : colors.secondary }]}
              >
                <Text style={[styles.sideBtnText, { color: side === s ? "#fff" : colors.mutedForeground }]}>{s} {selectedBase}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.orderTypes}>
            {(["Market", "Limit", "Stop"] as const).map((ot) => (
              <TouchableOpacity
                key={ot}
                onPress={() => setOrderType(ot)}
                style={[styles.orderTypeBtn, { borderBottomColor: orderType === ot ? (side === "Buy" ? colors.success : colors.destructive) : "transparent" }]}
              >
                <Text style={[styles.orderTypeText, { color: orderType === ot ? colors.foreground : colors.mutedForeground }]}>{ot}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          {orderType === "Limit" && (
            <View style={[styles.inputBox, { borderColor: colors.border }]}>
              <Text style={[styles.inputLabel, { color: colors.mutedForeground }]}>Limit Price (USDT)</Text>
              <TextInput
                style={[styles.inputField, { color: colors.foreground }]}
                placeholder={formatPrice(marketPrice)}
                placeholderTextColor={colors.mutedForeground}
                value={limitPrice}
                onChangeText={setLimitPrice}
                keyboardType="decimal-pad"
              />
            </View>
          )}

          <View style={[styles.inputBox, { borderColor: colors.border }]}>
            <Text style={[styles.inputLabel, { color: colors.mutedForeground }]}>Amount ({selectedBase})</Text>
            <TextInput
              style={[styles.inputField, { color: colors.foreground }]}
              placeholder="0.00"
              placeholderTextColor={colors.mutedForeground}
              value={amount}
              onChangeText={setAmount}
              keyboardType="decimal-pad"
            />
          </View>

          <View style={styles.pctRow}>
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
            <View style={[styles.summary, { backgroundColor: colors.secondary, borderRadius: 10 }]}>
              {[
                { label: "Total", value: `$${usdTotal.toFixed(2)}` },
                { label: "Fee (0.1%)", value: `$${fee.toFixed(4)}` },
                { label: "You receive", value: side === "Buy" ? `${numAmount.toFixed(6)} ${selectedBase}` : `$${(usdTotal - fee).toFixed(2)}` },
              ].map((r) => (
                <View key={r.label} style={styles.summaryRow}>
                  <Text style={[styles.summaryLabel, { color: colors.mutedForeground }]}>{r.label}</Text>
                  <Text style={[styles.summaryValue, { color: colors.foreground }]}>{r.value}</Text>
                </View>
              ))}
            </View>
          )}

          <View style={styles.balanceInfo}>
            <Text style={[styles.balInfoText, { color: colors.mutedForeground }]}>
              USDT: ${(usdt?.balance ?? 0).toFixed(2)}
            </Text>
            <Text style={[styles.balInfoText, { color: colors.mutedForeground }]}>
              {selectedBase}: {(baseCoin?.balance ?? 0).toFixed(6)}
            </Text>
          </View>

          <TouchableOpacity
            style={[styles.tradeBtn, { backgroundColor: side === "Buy" ? colors.success : colors.destructive }]}
            onPress={handleTrade}
            activeOpacity={0.88}
          >
            <Text style={styles.tradeBtnText}>{side} {selectedBase}</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  pairsBar: { borderBottomWidth: StyleSheet.hairlineWidth },
  pairsScroll: { paddingHorizontal: 8, paddingVertical: 6, gap: 2 },
  pairBtn: { paddingHorizontal: 12, paddingVertical: 8, borderBottomWidth: 2, marginHorizontal: 2 },
  pairText: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
  priceHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth },
  priceHeaderLeft: { flexDirection: "row", alignItems: "center", gap: 10 },
  pricePair: { fontSize: 17, fontFamily: "Inter_700Bold" },
  priceExchange: { fontSize: 11, fontFamily: "Inter_400Regular" },
  bigPrice: { fontSize: 22, fontFamily: "Inter_700Bold" },
  changeTag: { flexDirection: "row", alignItems: "center", gap: 3, paddingHorizontal: 7, paddingVertical: 3, borderRadius: 5, marginTop: 2 },
  changeTagText: { fontSize: 11, fontFamily: "Inter_600SemiBold" },
  statsScroll: { paddingHorizontal: 16, paddingVertical: 10, gap: 24, borderBottomWidth: StyleSheet.hairlineWidth },
  statBlock: { gap: 2 },
  statBlockLabel: { fontSize: 10, fontFamily: "Inter_400Regular" },
  statBlockValue: { fontSize: 12, fontFamily: "Inter_600SemiBold" },
  tabBar: { flexDirection: "row", paddingHorizontal: 16, borderBottomWidth: StyleSheet.hairlineWidth },
  tabBarBtn: { paddingVertical: 10, marginRight: 20, borderBottomWidth: 2 },
  tabBarText: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
  tfScroll: { paddingHorizontal: 16, paddingVertical: 10, gap: 8 },
  tfBtn: { paddingHorizontal: 12, paddingVertical: 5, borderRadius: 6 },
  tfText: { fontSize: 12, fontFamily: "Inter_600SemiBold" },
  orderBook: { paddingHorizontal: 12 },
  obColHeader: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 6, borderBottomWidth: StyleSheet.hairlineWidth },
  obColText: { flex: 1, fontSize: 10, fontFamily: "Inter_500Medium" },
  obRow: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 3, position: "relative" },
  obDepth: { position: "absolute", top: 0, bottom: 0 },
  obPrice: { flex: 1, fontSize: 12, fontFamily: "Inter_500Medium" },
  obAmt: { flex: 1, fontSize: 12, fontFamily: "Inter_400Regular", textAlign: "center" },
  obTotal: { flex: 1, fontSize: 12, fontFamily: "Inter_400Regular", textAlign: "right" },
  obMid: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingVertical: 7, borderRadius: 8, marginVertical: 4 },
  obMidPrice: { fontSize: 15, fontFamily: "Inter_700Bold" },
  obMidLabel: { fontSize: 10, fontFamily: "Inter_400Regular" },
  infoRow: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth },
  infoLabel: { fontSize: 13, fontFamily: "Inter_400Regular" },
  infoValue: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
  tradePanel: { padding: 16, gap: 12 },
  sideBtns: { flexDirection: "row", gap: 8 },
  sideBtn: { flex: 1, paddingVertical: 12, borderRadius: 10, alignItems: "center" },
  sideBtnText: { fontSize: 15, fontFamily: "Inter_700Bold" },
  orderTypes: { gap: 0, paddingVertical: 2 },
  orderTypeBtn: { paddingVertical: 8, marginRight: 20, borderBottomWidth: 2 },
  orderTypeText: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
  inputBox: { borderWidth: 1, borderRadius: 10, padding: 12 },
  inputLabel: { fontSize: 11, fontFamily: "Inter_400Regular", marginBottom: 5 },
  inputField: { fontSize: 20, fontFamily: "Inter_600SemiBold" },
  pctRow: { flexDirection: "row", gap: 8 },
  pctBtn: { flex: 1, paddingVertical: 8, borderRadius: 8, alignItems: "center" },
  pctText: { fontSize: 12, fontFamily: "Inter_600SemiBold" },
  summary: { padding: 12, gap: 6 },
  summaryRow: { flexDirection: "row", justifyContent: "space-between" },
  summaryLabel: { fontSize: 12, fontFamily: "Inter_400Regular" },
  summaryValue: { fontSize: 12, fontFamily: "Inter_600SemiBold" },
  balanceInfo: { flexDirection: "row", justifyContent: "space-between" },
  balInfoText: { fontSize: 11, fontFamily: "Inter_400Regular" },
  tradeBtn: { paddingVertical: 16, borderRadius: 12, alignItems: "center" },
  tradeBtnText: { fontSize: 16, fontFamily: "Inter_700Bold", color: "#fff" },
});
