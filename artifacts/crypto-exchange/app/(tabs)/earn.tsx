import { Feather } from "@expo/vector-icons";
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
import { useWallet } from "@/context/WalletContext";
import { COIN_PRICES } from "@/context/WalletContext";
import { STAKING_PRODUCTS, LIQUID_STAKING_PRODUCTS, EARN_PRODUCTS, MARKET_DATA } from "@/data/marketData";
import StakeModal from "@/components/StakeModal";

type EarnTab = "Staking" | "Liquid Staking" | "Earn";

export default function EarnScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { stakePositions, unstakePosition } = useWallet();
  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const [activeTab, setActiveTab] = useState<EarnTab>("Staking");
  const [stakeModal, setStakeModal] = useState<null | (typeof STAKING_PRODUCTS[0])>(null);

  const totalStakedUsd = stakePositions.reduce((sum, pos) => {
    const price = COIN_PRICES[pos.symbol] ?? 1;
    return sum + pos.amount * price;
  }, 0);

  const products = activeTab === "Staking" ? STAKING_PRODUCTS : activeTab === "Liquid Staking" ? LIQUID_STAKING_PRODUCTS : EARN_PRODUCTS;

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: topPad }]}>
        <Text style={[styles.title, { color: colors.foreground }]}>Earn</Text>
      </View>

      {totalStakedUsd > 0 && (
        <View style={[styles.summaryCard, { backgroundColor: colors.primary + "15", borderColor: colors.primary + "30", marginHorizontal: 16, marginBottom: 12 }]}>
          <View>
            <Text style={[styles.summaryLabel, { color: colors.mutedForeground }]}>Total Staked Value</Text>
            <Text style={[styles.summaryValue, { color: colors.foreground }]}>${totalStakedUsd.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</Text>
          </View>
          <View>
            <Text style={[styles.summaryLabel, { color: colors.mutedForeground }]}>Positions</Text>
            <Text style={[styles.summaryValue, { color: colors.foreground }]}>{stakePositions.length}</Text>
          </View>
        </View>
      )}

      <View style={[styles.tabRow, { borderBottomColor: colors.border }]}>
        {(["Staking", "Liquid Staking", "Earn"] as EarnTab[]).map((tab) => (
          <TouchableOpacity
            key={tab}
            onPress={() => setActiveTab(tab)}
            style={[styles.tabBtn, { borderBottomColor: activeTab === tab ? colors.primary : "transparent" }]}
          >
            <Text style={[styles.tabText, { color: activeTab === tab ? colors.primary : colors.mutedForeground }]}>{tab}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <ScrollView contentContainerStyle={{ padding: 16, gap: 10, paddingBottom: 100 }} showsVerticalScrollIndicator={false}>
        {activeTab === "Staking" && (
          <View style={[styles.infoBox, { backgroundColor: colors.secondary }]}>
            <Feather name="info" size={14} color={colors.mutedForeground} />
            <Text style={[styles.infoText, { color: colors.mutedForeground }]}>Stake your assets and earn passive rewards. Flexible staking lets you unstake anytime.</Text>
          </View>
        )}
        {activeTab === "Liquid Staking" && (
          <View style={[styles.infoBox, { backgroundColor: colors.secondary }]}>
            <Feather name="droplet" size={14} color={colors.primary} />
            <Text style={[styles.infoText, { color: colors.mutedForeground }]}>Stake and receive liquid tokens (stETH, mSOL, etc.) that you can use in DeFi while earning rewards.</Text>
          </View>
        )}
        {activeTab === "Earn" && (
          <View style={[styles.infoBox, { backgroundColor: colors.secondary }]}>
            <Feather name="trending-up" size={14} color={colors.primary} />
            <Text style={[styles.infoText, { color: colors.mutedForeground }]}>Subscribe to flexible or fixed-term savings products to earn higher yields.</Text>
          </View>
        )}

        {products.map((product, i) => {
          const coin = MARKET_DATA.find((c) => c.symbol === product.symbol);
          const typeColor = activeTab === "Earn" ? colors.primary : colors.success;
          return (
            <TouchableOpacity
              key={i}
              style={[styles.productCard, { backgroundColor: colors.card }]}
              onPress={() => setStakeModal(product as any)}
              activeOpacity={0.8}
            >
              <View style={styles.productTop}>
                <View style={[styles.productLogo, { backgroundColor: colors.secondary }]}>
                  <Text style={[styles.productLogoText, { color: colors.primary }]}>{coin?.logo ?? product.symbol[0]}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <View style={styles.productNameRow}>
                    <Text style={[styles.productName, { color: colors.foreground }]}>{product.name}</Text>
                    {product.tag ? (
                      <View style={[styles.productTag, { backgroundColor: typeColor + "22" }]}>
                        <Text style={[styles.productTagText, { color: typeColor }]}>{product.tag}</Text>
                      </View>
                    ) : null}
                  </View>
                  <Text style={[styles.productSub, { color: colors.mutedForeground }]}>
                    {product.lockDays === 0 ? "Flexible · No lock-up" : `Fixed · ${product.lockDays}-day lock`}
                  </Text>
                </View>
                <View style={{ alignItems: "flex-end" }}>
                  <Text style={[styles.apyLabel, { color: colors.mutedForeground }]}>APY</Text>
                  <Text style={[styles.apyValue, { color: typeColor }]}>{product.apy.toFixed(1)}%</Text>
                </View>
              </View>
              <View style={[styles.productFooter, { borderTopColor: colors.border }]}>
                <Text style={[styles.footerText, { color: colors.mutedForeground }]}>
                  Min: {product.minAmount} {product.symbol}
                </Text>
                <View style={[styles.subscribeBtn, { backgroundColor: typeColor }]}>
                  <Text style={[styles.subscribeBtnText, { color: activeTab === "Earn" ? "#1A1A1A" : "#fff" }]}>
                    {activeTab === "Liquid Staking" ? "Liquid Stake" : activeTab === "Earn" ? "Subscribe" : "Stake"}
                  </Text>
                </View>
              </View>
            </TouchableOpacity>
          );
        })}

        {stakePositions.length > 0 && (
          <>
            <Text style={[styles.sectionTitle, { color: colors.mutedForeground, marginTop: 8 }]}>MY POSITIONS</Text>
            {stakePositions.map((pos) => {
              const price = COIN_PRICES[pos.symbol] ?? 1;
              const usdValue = pos.amount * price;
              const daysStaked = (Date.now() - pos.startDate) / (1000 * 60 * 60 * 24);
              const earned = (pos.amount * pos.apy / 100) * (daysStaked / 365);
              const isLocked = pos.lockEnd && pos.lockEnd > Date.now();
              const typeColor = pos.type === "earn" ? colors.primary : colors.success;
              return (
                <View key={pos.id} style={[styles.positionCard, { backgroundColor: colors.card }]}>
                  <View style={styles.positionHeader}>
                    <View style={{ flex: 1 }}>
                      <View style={styles.positionTopRow}>
                        <Text style={[styles.positionSymbol, { color: colors.foreground }]}>{pos.symbol}</Text>
                        <View style={[styles.positionTypeBadge, { backgroundColor: typeColor + "22" }]}>
                          <Text style={[styles.positionTypeText, { color: typeColor }]}>{pos.type === "liquid" ? "Liquid" : pos.type === "earn" ? "Earn" : "Staked"}</Text>
                        </View>
                      </View>
                      <Text style={[styles.positionAmount, { color: colors.foreground }]}>
                        {pos.amount.toFixed(6)} {pos.symbol} · ${usdValue.toFixed(2)}
                      </Text>
                    </View>
                    <View style={{ alignItems: "flex-end", gap: 4 }}>
                      <Text style={[styles.positionApy, { color: typeColor }]}>{pos.apy}% APY</Text>
                      <Text style={[styles.positionEarned, { color: colors.success }]}>+{earned.toFixed(6)} {pos.symbol}</Text>
                    </View>
                  </View>
                  <TouchableOpacity
                    style={[styles.unstakeBtn, { backgroundColor: isLocked ? colors.secondary : colors.destructive + "22", borderColor: isLocked ? colors.border : colors.destructive + "44" }]}
                    onPress={() => {
                      if (!isLocked) unstakePosition(pos.id);
                    }}
                    disabled={!!isLocked}
                  >
                    <Text style={[styles.unstakeBtnText, { color: isLocked ? colors.mutedForeground : colors.destructive }]}>
                      {isLocked ? `Locked until ${new Date(pos.lockEnd!).toLocaleDateString()}` : "Unstake"}
                    </Text>
                  </TouchableOpacity>
                </View>
              );
            })}
          </>
        )}
      </ScrollView>

      {stakeModal && (
        <StakeModal
          visible={!!stakeModal}
          onClose={() => setStakeModal(null)}
          symbol={stakeModal.symbol}
          name={stakeModal.name}
          apy={stakeModal.apy}
          type={stakeModal.type}
          lockDays={stakeModal.lockDays}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: { paddingHorizontal: 20, paddingBottom: 12 },
  title: { fontSize: 26, fontFamily: "Inter_700Bold" },
  summaryCard: { flexDirection: "row", justifyContent: "space-around", padding: 16, borderRadius: 12, borderWidth: 1 },
  summaryLabel: { fontSize: 12, fontFamily: "Inter_400Regular", marginBottom: 2 },
  summaryValue: { fontSize: 18, fontFamily: "Inter_700Bold" },
  tabRow: { flexDirection: "row", paddingHorizontal: 16, borderBottomWidth: StyleSheet.hairlineWidth, marginBottom: 4 },
  tabBtn: { flex: 1, paddingVertical: 12, alignItems: "center", borderBottomWidth: 2 },
  tabText: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
  infoBox: { flexDirection: "row", gap: 8, padding: 12, borderRadius: 10, alignItems: "flex-start" },
  infoText: { flex: 1, fontSize: 12, fontFamily: "Inter_400Regular", lineHeight: 18 },
  productCard: { borderRadius: 14, overflow: "hidden" },
  productTop: { flexDirection: "row", alignItems: "center", gap: 12, padding: 16 },
  productLogo: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center" },
  productLogoText: { fontSize: 18, fontFamily: "Inter_700Bold" },
  productNameRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  productName: { fontSize: 14, fontFamily: "Inter_600SemiBold" },
  productTag: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
  productTagText: { fontSize: 10, fontFamily: "Inter_600SemiBold" },
  productSub: { fontSize: 12, fontFamily: "Inter_400Regular", marginTop: 2 },
  apyLabel: { fontSize: 11, fontFamily: "Inter_400Regular" },
  apyValue: { fontSize: 20, fontFamily: "Inter_700Bold" },
  productFooter: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingVertical: 12, borderTopWidth: StyleSheet.hairlineWidth },
  footerText: { fontSize: 12, fontFamily: "Inter_400Regular" },
  subscribeBtn: { paddingHorizontal: 16, paddingVertical: 7, borderRadius: 8 },
  subscribeBtnText: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
  sectionTitle: { fontSize: 11, fontFamily: "Inter_600SemiBold", letterSpacing: 1 },
  positionCard: { borderRadius: 14, overflow: "hidden", padding: 16, gap: 12 },
  positionHeader: { flexDirection: "row", alignItems: "flex-start" },
  positionTopRow: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 4 },
  positionSymbol: { fontSize: 15, fontFamily: "Inter_700Bold" },
  positionTypeBadge: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 4 },
  positionTypeText: { fontSize: 10, fontFamily: "Inter_600SemiBold" },
  positionAmount: { fontSize: 13, fontFamily: "Inter_500Medium" },
  positionApy: { fontSize: 14, fontFamily: "Inter_700Bold" },
  positionEarned: { fontSize: 11, fontFamily: "Inter_500Medium" },
  unstakeBtn: { padding: 10, borderRadius: 8, alignItems: "center", borderWidth: 1 },
  unstakeBtnText: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
});
