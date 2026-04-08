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
import { useWallet } from "@/context/WalletContext";
import { MARKET_DATA, MarketCoin, formatPrice, formatVolume, formatMarketCap } from "@/data/marketData";
import CoinLogo from "@/components/CoinLogo";

const FILTERS = ["All", "Gainers", "Losers", "Volume", "Market Cap"];

export default function MarketsScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { totalCexUsd } = useWallet();
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("All");
  const topPad = Platform.OS === "web" ? 67 : insets.top;

  let filtered = MARKET_DATA.filter(
    (c) =>
      c.symbol.toLowerCase().includes(search.toLowerCase()) ||
      c.name.toLowerCase().includes(search.toLowerCase())
  );

  if (filter === "Gainers") filtered = [...filtered].sort((a, b) => b.change24h - a.change24h).slice(0, 10);
  else if (filter === "Losers") filtered = [...filtered].sort((a, b) => a.change24h - b.change24h).slice(0, 10);
  else if (filter === "Volume") filtered = [...filtered].sort((a, b) => b.volume24h - a.volume24h);
  else if (filter === "Market Cap") filtered = [...filtered].sort((a, b) => b.marketCap - a.marketCap);

  const trending = [...MARKET_DATA]
    .sort((a, b) => Math.abs(b.change24h) - Math.abs(a.change24h))
    .slice(0, 5);

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: topPad, backgroundColor: colors.background }]}>
        <View>
          <Text style={[styles.greeting, { color: colors.mutedForeground }]}>Good morning</Text>
          <Text style={[styles.portfolioVal, { color: colors.foreground }]}>
            ${totalCexUsd.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </Text>
        </View>
        <View style={styles.headerRight}>
          <TouchableOpacity style={[styles.iconBtn, { backgroundColor: colors.secondary }]}>
            <Feather name="bell" size={17} color={colors.mutedForeground} />
          </TouchableOpacity>
          <TouchableOpacity style={[styles.iconBtn, { backgroundColor: colors.secondary }]}>
            <Feather name="search" size={17} color={colors.mutedForeground} />
          </TouchableOpacity>
        </View>
      </View>

      <FlatList
        data={filtered}
        keyExtractor={(item) => item.symbol}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={() => (
          <>
            {/* Stats row */}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.statsRow}>
              <StatChip label="24h Vol" value="$94.2B" icon="activity" color={colors.primary} colors={colors} />
              <StatChip label="Market Cap" value="$2.48T" icon="globe" color={colors.success} colors={colors} />
              <StatChip label="BTC Dom." value="53.2%" icon="pie-chart" color={colors.foreground} colors={colors} />
              <StatChip label="Fear & Greed" value="72 Greed" icon="trending-up" color="#F0B90B" colors={colors} />
            </ScrollView>

            {/* Search */}
            <View style={[styles.searchBar, { backgroundColor: colors.secondary }]}>
              <Feather name="search" size={15} color={colors.mutedForeground} />
              <TextInput
                style={[styles.searchInput, { color: colors.foreground }]}
                placeholder="Search coins, tokens..."
                placeholderTextColor={colors.mutedForeground}
                value={search}
                onChangeText={setSearch}
              />
              {search.length > 0 && (
                <TouchableOpacity onPress={() => setSearch("")}>
                  <Feather name="x" size={14} color={colors.mutedForeground} />
                </TouchableOpacity>
              )}
            </View>

            {/* Trending */}
            {!search && (
              <View style={{ marginBottom: 4 }}>
                <View style={styles.sectionRow}>
                  <Text style={[styles.sectionLabel, { color: colors.mutedForeground }]}>TRENDING</Text>
                  <View style={[styles.liveTag, { backgroundColor: colors.destructive }]}>
                    <Text style={styles.liveText}>LIVE</Text>
                  </View>
                </View>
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
                        <CoinLogo logo={coin.logo} color={coin.color} size={36} />
                        <Text style={[styles.trendSymbol, { color: colors.foreground }]}>{coin.symbol}</Text>
                        <Text style={[styles.trendPrice, { color: colors.mutedForeground }]}>${formatPrice(coin.price)}</Text>
                        <View style={[styles.trendChangeBadge, { backgroundColor: isPos ? colors.success + "20" : colors.destructive + "20" }]}>
                          <Text style={[styles.trendChange, { color: isPos ? colors.success : colors.destructive }]}>
                            {isPos ? "+" : ""}{coin.change24h.toFixed(2)}%
                          </Text>
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              </View>
            )}

            {/* Filters */}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
              {FILTERS.map((f) => (
                <TouchableOpacity
                  key={f}
                  onPress={() => setFilter(f)}
                  style={[styles.filterChip, {
                    backgroundColor: filter === f ? colors.primary : colors.secondary,
                  }]}
                >
                  <Text style={[styles.filterText, { color: filter === f ? colors.primaryForeground : colors.mutedForeground }]}>{f}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            {/* List header */}
            <View style={[styles.listHeader, { borderBottomColor: colors.border }]}>
              <Text style={[styles.listHeaderText, { color: colors.mutedForeground, flex: 2.5 }]}>Name</Text>
              <Text style={[styles.listHeaderText, { color: colors.mutedForeground, flex: 1.5, textAlign: "right" }]}>Price</Text>
              <Text style={[styles.listHeaderText, { color: colors.mutedForeground, flex: 1, textAlign: "right" }]}>24h %</Text>
              <Text style={[styles.listHeaderText, { color: colors.mutedForeground, flex: 1.2, textAlign: "right" }]}>Vol</Text>
            </View>
          </>
        )}
        renderItem={({ item, index }) => (
          <MarketRow
            coin={item}
            rank={index + 1}
            onPress={() => router.push({ pathname: "/(tabs)/trade", params: { symbol: item.symbol } })}
          />
        )}
        contentContainerStyle={{ paddingBottom: 100 }}
      />
    </View>
  );
}

function StatChip({ label, value, icon, color, colors }: { label: string; value: string; icon: string; color: string; colors: any }) {
  return (
    <View style={[styles.statChip, { backgroundColor: colors.card }]}>
      <Feather name={icon as any} size={12} color={color} />
      <View>
        <Text style={[styles.statChipLabel, { color: colors.mutedForeground }]}>{label}</Text>
        <Text style={[styles.statChipValue, { color: colors.foreground }]}>{value}</Text>
      </View>
    </View>
  );
}

function MarketRow({ coin, rank, onPress }: { coin: MarketCoin; rank: number; onPress: () => void }) {
  const { colors } = useTheme();
  const isPos = coin.change24h >= 0;
  return (
    <TouchableOpacity style={[styles.row, { borderBottomColor: colors.border }]} onPress={onPress} activeOpacity={0.7}>
      <View style={[styles.rowLeft]}>
        <Text style={[styles.rowRank, { color: colors.mutedForeground }]}>{rank}</Text>
        <CoinLogo logo={coin.logo} color={coin.color} size={38} />
        <View>
          <Text style={[styles.rowSymbol, { color: colors.foreground }]}>{coin.symbol}</Text>
          <Text style={[styles.rowName, { color: colors.mutedForeground }]} numberOfLines={1}>{coin.name}</Text>
        </View>
      </View>
      <Text style={[styles.rowPrice, { color: colors.foreground }]}>${formatPrice(coin.price)}</Text>
      <View style={[styles.changeBadge, { backgroundColor: isPos ? colors.success + "18" : colors.destructive + "18" }]}>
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
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 20, paddingBottom: 14 },
  greeting: { fontSize: 12, fontFamily: "Inter_400Regular", marginBottom: 2 },
  portfolioVal: { fontSize: 22, fontFamily: "Inter_700Bold" },
  headerRight: { flexDirection: "row", gap: 8 },
  iconBtn: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  statsRow: { paddingHorizontal: 16, paddingBottom: 12, gap: 10 },
  statChip: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 12 },
  statChipLabel: { fontSize: 10, fontFamily: "Inter_400Regular" },
  statChipValue: { fontSize: 13, fontFamily: "Inter_700Bold" },
  searchBar: { flexDirection: "row", alignItems: "center", gap: 8, marginHorizontal: 16, marginBottom: 12, padding: 11, borderRadius: 12 },
  searchInput: { flex: 1, fontSize: 14, fontFamily: "Inter_400Regular" },
  sectionRow: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 20, marginBottom: 10 },
  sectionLabel: { fontSize: 11, fontFamily: "Inter_600SemiBold", letterSpacing: 0.8 },
  liveTag: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
  liveText: { fontSize: 9, fontFamily: "Inter_700Bold", color: "#fff", letterSpacing: 1 },
  trendScroll: { paddingHorizontal: 16, gap: 10, paddingBottom: 12 },
  trendCard: { width: 120, padding: 12, borderRadius: 14, gap: 6, alignItems: "center" },
  trendSymbol: { fontSize: 13, fontFamily: "Inter_700Bold" },
  trendPrice: { fontSize: 11, fontFamily: "Inter_500Medium" },
  trendChangeBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  trendChange: { fontSize: 12, fontFamily: "Inter_700Bold" },
  filterRow: { paddingHorizontal: 16, gap: 8, paddingBottom: 10 },
  filterChip: { paddingHorizontal: 16, paddingVertical: 7, borderRadius: 20 },
  filterText: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
  listHeader: { flexDirection: "row", alignItems: "center", paddingHorizontal: 16, paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth },
  listHeaderText: { fontSize: 11, fontFamily: "Inter_500Medium" },
  row: { flexDirection: "row", alignItems: "center", paddingVertical: 12, paddingHorizontal: 12, borderBottomWidth: StyleSheet.hairlineWidth },
  rowLeft: { flex: 2.5, flexDirection: "row", alignItems: "center", gap: 8 },
  rowRank: { fontSize: 11, fontFamily: "Inter_400Regular", width: 18, textAlign: "center" },
  rowSymbol: { fontSize: 14, fontFamily: "Inter_600SemiBold" },
  rowName: { fontSize: 11, fontFamily: "Inter_400Regular", maxWidth: 70 },
  rowPrice: { flex: 1.5, fontSize: 13, fontFamily: "Inter_600SemiBold", textAlign: "right" },
  changeBadge: { flex: 1, paddingHorizontal: 4, paddingVertical: 3, borderRadius: 5, alignItems: "center", marginHorizontal: 4 },
  changeText: { fontSize: 11, fontFamily: "Inter_600SemiBold" },
  rowVol: { flex: 1.2, fontSize: 11, fontFamily: "Inter_400Regular", textAlign: "right" },
});
