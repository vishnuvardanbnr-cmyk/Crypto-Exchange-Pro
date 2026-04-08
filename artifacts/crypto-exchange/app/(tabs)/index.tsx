import { Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useState } from "react";
import {
  FlatList,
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
import { MARKET_DATA, MarketCoin, formatPrice, formatVolume } from "@/data/marketData";

const FILTERS = ["All", "Top Gainers", "Top Losers", "Volume"];

export default function MarketsScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("All");

  const topPad = Platform.OS === "web" ? 67 : insets.top;

  let filtered = MARKET_DATA.filter(
    (c) =>
      c.symbol.toLowerCase().includes(search.toLowerCase()) ||
      c.name.toLowerCase().includes(search.toLowerCase())
  );

  if (filter === "Top Gainers") filtered = [...filtered].sort((a, b) => b.change24h - a.change24h).slice(0, 8);
  if (filter === "Top Losers") filtered = [...filtered].sort((a, b) => a.change24h - b.change24h).slice(0, 8);
  if (filter === "Volume") filtered = [...filtered].sort((a, b) => b.volume24h - a.volume24h);

  const trending = [...MARKET_DATA].sort((a, b) => Math.abs(b.change24h) - Math.abs(a.change24h)).slice(0, 4);

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: topPad }]}>
        <Text style={[styles.headerTitle, { color: colors.foreground }]}>Markets</Text>
        <TouchableOpacity style={[styles.notifBtn, { backgroundColor: colors.secondary }]}>
          <Feather name="bell" size={18} color={colors.mutedForeground} />
        </TouchableOpacity>
      </View>

      <View style={[styles.searchBar, { backgroundColor: colors.secondary, marginHorizontal: 16, marginBottom: 12 }]}>
        <Feather name="search" size={16} color={colors.mutedForeground} />
        <TextInput
          style={[styles.searchInput, { color: colors.foreground }]}
          placeholder="Search coins..."
          placeholderTextColor={colors.mutedForeground}
          value={search}
          onChangeText={setSearch}
        />
        {search.length > 0 && (
          <TouchableOpacity onPress={() => setSearch("")}>
            <Feather name="x" size={16} color={colors.mutedForeground} />
          </TouchableOpacity>
        )}
      </View>

      <View style={styles.trendSection}>
        <Text style={[styles.sectionTitle, { color: colors.mutedForeground }]}>TRENDING</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.trendScroll}>
          {trending.map((coin) => {
            const isPos = coin.change24h >= 0;
            return (
              <TouchableOpacity
                key={coin.symbol}
                style={[styles.trendCard, { backgroundColor: colors.card }]}
                onPress={() => router.push({ pathname: "/(tabs)/trade", params: { symbol: coin.symbol } })}
                activeOpacity={0.8}
              >
                <View style={[styles.trendLogo, { backgroundColor: colors.secondary }]}>
                  <Text style={[styles.trendLogoText, { color: colors.primary }]}>{coin.logo}</Text>
                </View>
                <Text style={[styles.trendSymbol, { color: colors.foreground }]}>{coin.symbol}</Text>
                <Text style={[styles.trendPrice, { color: colors.foreground }]}>${formatPrice(coin.price)}</Text>
                <Text style={[styles.trendChange, { color: isPos ? colors.success : colors.destructive }]}>
                  {isPos ? "+" : ""}{coin.change24h.toFixed(2)}%
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterScroll} style={{ marginBottom: 4 }}>
        {FILTERS.map((f) => (
          <TouchableOpacity
            key={f}
            onPress={() => setFilter(f)}
            style={[styles.filterChip, { backgroundColor: filter === f ? colors.primary : colors.secondary }]}
          >
            <Text style={[styles.filterText, { color: filter === f ? colors.primaryForeground : colors.mutedForeground }]}>{f}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      <View style={[styles.listHeader, { borderBottomColor: colors.border }]}>
        <Text style={[styles.listHeaderText, { color: colors.mutedForeground, flex: 2 }]}>Name</Text>
        <Text style={[styles.listHeaderText, { color: colors.mutedForeground }]}>Price</Text>
        <Text style={[styles.listHeaderText, { color: colors.mutedForeground }]}>24h</Text>
        <Text style={[styles.listHeaderText, { color: colors.mutedForeground }]}>Vol</Text>
      </View>

      <FlatList
        data={filtered}
        keyExtractor={(item) => item.symbol}
        renderItem={({ item }) => <MarketRow coin={item} onPress={() => router.push({ pathname: "/(tabs)/trade", params: { symbol: item.symbol } })} />}
        contentContainerStyle={{ paddingBottom: 100 }}
        showsVerticalScrollIndicator={false}
      />
    </View>
  );
}

function MarketRow({ coin, onPress }: { coin: MarketCoin; onPress: () => void }) {
  const { colors } = useTheme();
  const isPos = coin.change24h >= 0;
  return (
    <TouchableOpacity style={[styles.row, { borderBottomColor: colors.border }]} onPress={onPress} activeOpacity={0.7}>
      <View style={[styles.rowLeft]}>
        <View style={[styles.rowLogo, { backgroundColor: colors.secondary }]}>
          <Text style={[styles.rowLogoText, { color: colors.primary }]}>{coin.logo}</Text>
        </View>
        <View>
          <Text style={[styles.rowSymbol, { color: colors.foreground }]}>{coin.symbol}</Text>
          <Text style={[styles.rowName, { color: colors.mutedForeground }]}>{coin.name}</Text>
        </View>
      </View>
      <Text style={[styles.rowPrice, { color: colors.foreground }]}>${formatPrice(coin.price)}</Text>
      <View style={[styles.changeBadge, { backgroundColor: isPos ? colors.success + "22" : colors.destructive + "22" }]}>
        <Text style={[styles.changeText, { color: isPos ? colors.success : colors.destructive }]}>
          {isPos ? "+" : ""}{coin.change24h.toFixed(2)}%
        </Text>
      </View>
      <Text style={[styles.rowVol, { color: colors.mutedForeground }]}>{formatVolume(coin.volume24h)}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 20, paddingBottom: 12 },
  headerTitle: { fontSize: 26, fontFamily: "Inter_700Bold" },
  notifBtn: { width: 38, height: 38, borderRadius: 19, alignItems: "center", justifyContent: "center" },
  searchBar: { flexDirection: "row", alignItems: "center", gap: 8, padding: 10, borderRadius: 10 },
  searchInput: { flex: 1, fontSize: 14, fontFamily: "Inter_400Regular" },
  trendSection: { marginBottom: 12 },
  sectionTitle: { fontSize: 11, fontFamily: "Inter_600SemiBold", letterSpacing: 1, paddingHorizontal: 20, marginBottom: 10 },
  trendScroll: { paddingHorizontal: 16, gap: 10 },
  trendCard: { width: 110, padding: 12, borderRadius: 12, gap: 6 },
  trendLogo: { width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center" },
  trendLogoText: { fontSize: 14, fontFamily: "Inter_700Bold" },
  trendSymbol: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
  trendPrice: { fontSize: 12, fontFamily: "Inter_500Medium" },
  trendChange: { fontSize: 12, fontFamily: "Inter_600SemiBold" },
  filterScroll: { paddingHorizontal: 16, gap: 8, paddingBottom: 12 },
  filterChip: { paddingHorizontal: 16, paddingVertical: 7, borderRadius: 20 },
  filterText: { fontSize: 13, fontFamily: "Inter_500Medium" },
  listHeader: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  listHeaderText: { fontSize: 11, fontFamily: "Inter_500Medium", textAlign: "right" },
  row: { flexDirection: "row", alignItems: "center", paddingVertical: 12, paddingHorizontal: 16, borderBottomWidth: StyleSheet.hairlineWidth },
  rowLeft: { flex: 2, flexDirection: "row", alignItems: "center", gap: 10 },
  rowLogo: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  rowLogoText: { fontSize: 14, fontFamily: "Inter_700Bold" },
  rowSymbol: { fontSize: 14, fontFamily: "Inter_600SemiBold" },
  rowName: { fontSize: 11, fontFamily: "Inter_400Regular" },
  rowPrice: { fontSize: 13, fontFamily: "Inter_600SemiBold", textAlign: "right", minWidth: 80 },
  changeBadge: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4, minWidth: 60, alignItems: "center" },
  changeText: { fontSize: 11, fontFamily: "Inter_500Medium" },
  rowVol: { fontSize: 11, fontFamily: "Inter_400Regular", textAlign: "right", minWidth: 50 },
});
