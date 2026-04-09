import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useRouter, useFocusEffect } from "expo-router";
import React, { useCallback, useRef, useState } from "react";
import {
  ActivityIndicator,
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
import { useAuth } from "@/context/AuthContext";
import { useNotifications } from "@/context/NotificationsContext";
import CoinLogo from "@/components/CoinLogo";
import CreateDexWallet from "@/components/CreateDexWallet";
import { useActiveExchange } from "@/context/ActiveExchangeContext";
import type { UnifiedBalance } from "@/context/ActiveExchangeContext";

type WalletTab = "CEX" | "DEX";

export default function WalletScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user } = useAuth();
  const { unreadCount } = useNotifications();
  const {
    cexBalances, dexBalances, transactions, totalCexUsd, totalDexUsd,
    dexCreated, dexAddress, dexSeedPhrase, depositToDex,
  } = useWallet();
  const { getPrice, connected } = useLivePrice();
  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const scrollRef = useRef<ScrollView>(null);
  useFocusEffect(useCallback(() => {
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, []));
  const [activeTab, setActiveTab] = useState<WalletTab>("CEX");
  const [showSeed, setShowSeed] = useState(false);
  const [showTransfer, setShowTransfer] = useState(false);
  const [transferSymbol, setTransferSymbol] = useState("ETH");
  const [hideBalance, setHideBalance] = useState(false);
  const [showDeposit, setShowDeposit] = useState(false);
  const [showWithdraw, setShowWithdraw] = useState(false);
  const { isConnected: binanceConnected, getAccount, meta: exchangeMeta } = useActiveExchange();
  const [binanceBalances, setBinanceBalances] = useState<UnifiedBalance[]>([]);
  const [binanceLoading, setBinanceLoading] = useState(false);
  const [binanceFetched, setBinanceFetched] = useState(false);

  useFocusEffect(useCallback(() => {
    if (!binanceConnected) { setBinanceBalances([]); setBinanceFetched(false); return; }
    setBinanceLoading(true);
    getAccount().then((acct) => {
      setBinanceLoading(false);
      setBinanceFetched(true);
      if (acct) setBinanceBalances(acct.balances);
    });
  }, [binanceConnected, getAccount]));

  const liveCexTotal = cexBalances.reduce((sum, coin) => {
    const lp = getPrice(coin.symbol);
    const price = lp > 0 ? lp : (coin.balance > 0 ? coin.usdValue / coin.balance : 0);
    return sum + coin.balance * price;
  }, 0) || totalCexUsd;

  const liveDexTotal = dexBalances.reduce((sum, coin) => {
    const lp = getPrice(coin.symbol);
    const price = lp > 0 ? lp : (coin.balance > 0 ? coin.usdValue / coin.balance : 0);
    return sum + coin.balance * price;
  }, 0) || totalDexUsd;

  const enrichedCex = cexBalances.map((coin) => {
    const lp = getPrice(coin.symbol);
    if (lp <= 0 || coin.balance <= 0) return coin;
    return { ...coin, usdValue: coin.balance * lp };
  });
  const enrichedDex = dexBalances.map((coin) => {
    const lp = getPrice(coin.symbol);
    if (lp <= 0 || coin.balance <= 0) return coin;
    return { ...coin, usdValue: coin.balance * lp };
  });

  const balances = activeTab === "CEX" ? enrichedCex : enrichedDex;
  const totalUsd = activeTab === "CEX" ? liveCexTotal : liveDexTotal;
  const change24h = 2.4;
  const changeUsd = (totalUsd * change24h) / 100;

  const handleTransfer = (symbol: string, amount: number) => {
    const bal = cexBalances.find((c) => c.symbol === symbol);
    if (!bal || bal.balance < amount) {
      Alert.alert("Insufficient Balance", `Not enough ${symbol} in exchange wallet.`);
      return;
    }
    depositToDex(symbol, amount);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    Alert.alert("Transfer Complete", `${amount} ${symbol} moved to DeFi wallet.`);
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <View style={[styles.topNav, { paddingTop: topPad, borderBottomColor: colors.border }]}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          {user ? (
            <TouchableOpacity onPress={() => router.push("/settings")}>
              <View style={[styles.avatarCircle, { backgroundColor: colors.primary }]}>
                <Text style={styles.avatarText}>{(user.displayName ?? "?")[0].toUpperCase()}</Text>
              </View>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity onPress={() => router.push("/auth")} style={[styles.signInBadge, { backgroundColor: colors.primary }]}>
              <Feather name="user" size={13} color={colors.primaryForeground} />
              <Text style={[styles.signInText, { color: colors.primaryForeground }]}>Sign In</Text>
            </TouchableOpacity>
          )}
          <Text style={[styles.navTitle, { color: colors.foreground }]}>Wallet</Text>
        </View>
        <View style={styles.navActions}>
          <TouchableOpacity style={[styles.navBtn, { backgroundColor: colors.secondary }]} onPress={() => router.push("/(tabs)/notifications")}>
            <Feather name="bell" size={16} color={colors.mutedForeground} />
            {unreadCount > 0 && <View style={[styles.badge, { backgroundColor: "#FF4B4B" }]}><Text style={styles.badgeText}>{unreadCount > 9 ? "9+" : String(unreadCount)}</Text></View>}
          </TouchableOpacity>
          <TouchableOpacity style={[styles.navBtn, { backgroundColor: colors.secondary }]} onPress={() => setShowDeposit(true)}>
            <Feather name="download" size={16} color={colors.mutedForeground} />
          </TouchableOpacity>
          <TouchableOpacity style={[styles.navBtn, { backgroundColor: colors.secondary }]} onPress={() => setShowWithdraw(true)}>
            <Feather name="upload" size={16} color={colors.mutedForeground} />
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.navBtn, { backgroundColor: colors.secondary }]}
            onPress={() => Alert.alert("Transaction History", `${transactions.length} transaction${transactions.length !== 1 ? "s" : ""} recorded.\n\nScroll down to see your recent activity.`)}
          >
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
            <View style={styles.tabInner}>
              <Feather
                name={tab === "CEX" ? "server" : "shield"}
                size={14}
                color={activeTab === tab ? colors.primary : colors.mutedForeground}
              />
              <Text style={[styles.tabText, { color: activeTab === tab ? colors.primary : colors.mutedForeground }]}>
                {tab === "CEX" ? "Exchange Wallet" : "DeFi Wallet"}
              </Text>
            </View>
          </TouchableOpacity>
        ))}
      </View>

      {activeTab === "DEX" && !dexCreated ? (
        <ScrollView showsVerticalScrollIndicator={false}>
          <CreateDexWallet />
        </ScrollView>
      ) : (
        <ScrollView ref={scrollRef} contentContainerStyle={{ paddingBottom: 100 }} showsVerticalScrollIndicator={false}>
          {/* Balance Card */}
          <View style={[styles.balanceCard, { backgroundColor: activeTab === "CEX" ? colors.card : colors.secondary, margin: 16, borderRadius: 20 }]}>
            <View style={styles.balanceCardTop}>
              <View>
                <Text style={[styles.balanceLabel, { color: colors.mutedForeground }]}>
                  {activeTab === "CEX" ? "Exchange Balance" : "DeFi Wallet Balance"}
                </Text>
                <View style={styles.balanceRow}>
                  <Text style={[styles.balanceValue, { color: colors.foreground }]}>
                    {hideBalance ? "••••••" : `$${totalUsd.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
                  </Text>
                  <TouchableOpacity onPress={() => setHideBalance(!hideBalance)} style={{ marginLeft: 8 }}>
                    <Feather name={hideBalance ? "eye-off" : "eye"} size={16} color={colors.mutedForeground} />
                  </TouchableOpacity>
                </View>
                {!hideBalance && (
                  <View style={styles.changeRow}>
                    <Feather name="trending-up" size={12} color={colors.success} />
                    <Text style={[styles.changeText, { color: colors.success }]}>+{change24h}%</Text>
                    <Text style={[styles.changeUsd, { color: colors.mutedForeground }]}>+${changeUsd.toFixed(2)} today</Text>
                  </View>
                )}
              </View>
              <View style={{ alignItems: "flex-end", gap: 6 }}>
                {activeTab === "CEX" ? (
                  <View style={[styles.walletTypeBadge, { backgroundColor: colors.primary + "20" }]}>
                    <Feather name="server" size={14} color={colors.primary} />
                    <Text style={[styles.walletTypeText, { color: colors.primary }]}>Custodial</Text>
                  </View>
                ) : (
                  <View style={[styles.walletTypeBadge, { backgroundColor: colors.success + "20" }]}>
                    <Feather name="shield" size={14} color={colors.success} />
                    <Text style={[styles.walletTypeText, { color: colors.success }]}>Self-Custody</Text>
                  </View>
                )}
                <View style={[styles.liveBadge, { backgroundColor: connected ? "#00C08718" : colors.secondary }]}>
                  <View style={[styles.liveDotSmall, { backgroundColor: connected ? "#00C087" : "#888" }]} />
                  <Text style={[styles.liveBadgeText, { color: connected ? "#00C087" : colors.mutedForeground }]}>
                    {connected ? "Live" : "Loading"}
                  </Text>
                </View>
              </View>
            </View>

            {activeTab === "CEX" ? (
              <View style={styles.actionRow}>
                <ActionButton icon="arrow-down-circle" label="Deposit" color={colors.success} onPress={() => setShowDeposit(true)} />
                <ActionButton icon="arrow-up-circle" label="Withdraw" color={colors.primary} onPress={() => setShowWithdraw(true)} />
                <ActionButton icon="send" label="Transfer" color={colors.foreground} onPress={() => setShowTransfer(true)} />
                <ActionButton icon="repeat" label="Convert" color={colors.mutedForeground} onPress={() => Alert.alert("Convert", "Use the Swap tab to convert between assets instantly.")} />
              </View>
            ) : (
              <View style={{ gap: 10 }}>
                <View style={[styles.addressRow, { backgroundColor: colors.background + "80" }]}>
                  <Feather name="link" size={13} color={colors.mutedForeground} />
                  <Text style={[styles.addressText, { color: colors.foreground }]} numberOfLines={1}>{dexAddress}</Text>
                  <TouchableOpacity onPress={() => Haptics.selectionAsync()}>
                    <Feather name="copy" size={13} color={colors.primary} />
                  </TouchableOpacity>
                </View>
                <View style={styles.dexBtnRow}>
                  <TouchableOpacity style={[styles.dexBtn, { backgroundColor: colors.primary }]} onPress={() => setShowTransfer(true)} activeOpacity={0.85}>
                    <Feather name="arrow-down" size={14} color={colors.primaryForeground} />
                    <Text style={[styles.dexBtnText, { color: colors.primaryForeground }]}>Move from Exchange</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={[styles.dexBtn, { backgroundColor: colors.secondary, borderWidth: 1, borderColor: colors.border }]} onPress={() => setShowSeed(true)} activeOpacity={0.85}>
                    <Feather name="key" size={14} color={colors.mutedForeground} />
                    <Text style={[styles.dexBtnText, { color: colors.mutedForeground }]}>Backup Seed</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}
          </View>

          {/* Asset Allocation mini chart */}
          {balances.length > 0 && (
            <View style={{ paddingHorizontal: 16, marginBottom: 4 }}>
              <View style={styles.allocationBar}>
                {balances.slice(0, 6).map((coin, i) => {
                  const pct = totalUsd > 0 ? (coin.usdValue / totalUsd) * 100 : 0;
                  return (
                    <View
                      key={coin.symbol}
                      style={[styles.allocationSegment, {
                        width: `${pct}%` as any,
                        backgroundColor: coin.color,
                        borderRadius: i === 0 ? 3 : i === Math.min(5, balances.length - 1) ? 3 : 0,
                      }]}
                    />
                  );
                })}
              </View>
              <View style={styles.allocationLegend}>
                {balances.slice(0, 4).map((coin) => (
                  <View key={coin.symbol} style={styles.legendItem}>
                    <View style={[styles.legendDot, { backgroundColor: coin.color }]} />
                    <Text style={[styles.legendText, { color: colors.mutedForeground }]}>{coin.symbol}</Text>
                  </View>
                ))}
                {balances.length > 4 && (
                  <Text style={[styles.legendText, { color: colors.mutedForeground }]}>+{balances.length - 4} more</Text>
                )}
              </View>
            </View>
          )}

          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: colors.mutedForeground }]}>
              {activeTab === "CEX" ? "ASSETS" : "TOKENS"} · {balances.length}
            </Text>
            <TouchableOpacity>
              <Text style={[styles.sectionAction, { color: colors.primary }]}>Manage</Text>
            </TouchableOpacity>
          </View>

          {balances.length === 0 ? (
            <View style={styles.emptyState}>
              <Feather name={activeTab === "DEX" ? "database" : "inbox"} size={44} color={colors.border} />
              <Text style={[styles.emptyTitle, { color: colors.foreground }]}>No tokens yet</Text>
              <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>
                {activeTab === "DEX"
                  ? "Move assets from your exchange wallet to get started."
                  : "Buy or deposit crypto to get started."}
              </Text>
            </View>
          ) : (
            <View style={[styles.assetList, { backgroundColor: colors.card, marginHorizontal: 16, borderRadius: 16 }]}>
              {balances.map((coin, index) => {
                const pct = totalUsd > 0 ? (coin.usdValue / totalUsd) * 100 : 0;
                const isPos = coin.change24h >= 0;
                return (
                  <View
                    key={coin.symbol}
                    style={[
                      styles.assetItem,
                      { borderBottomColor: colors.border },
                      index < balances.length - 1 && styles.assetBorder,
                    ]}
                  >
                    <CoinLogo logo={coin.logo} color={coin.color} size={44} />
                    <View style={{ flex: 1, gap: 3 }}>
                      <View style={styles.assetTopRow}>
                        <Text style={[styles.assetSymbol, { color: colors.foreground }]}>{coin.symbol}</Text>
                        <Text style={[styles.assetUsd, { color: colors.foreground }]}>
                          {hideBalance ? "••••" : `$${coin.usdValue.toFixed(2)}`}
                        </Text>
                      </View>
                      <View style={styles.assetBottomRow}>
                        <Text style={[styles.assetBalance, { color: colors.mutedForeground }]}>
                          {hideBalance ? "•••" : coin.balance.toFixed(coin.balance > 100 ? 2 : 6)}
                        </Text>
                        <View style={styles.assetRight}>
                          <Text style={[styles.assetPct, { color: colors.mutedForeground }]}>{pct.toFixed(1)}%</Text>
                          <View style={[styles.changePill, { backgroundColor: isPos ? colors.success + "18" : colors.destructive + "18" }]}>
                            <Text style={[styles.changeVal, { color: isPos ? colors.success : colors.destructive }]}>
                              {isPos ? "+" : ""}{coin.change24h.toFixed(2)}%
                            </Text>
                          </View>
                        </View>
                      </View>
                    </View>
                  </View>
                );
              })}
            </View>
          )}

          {binanceConnected && (
            <>
              <View style={[styles.sectionHeader, { marginTop: 16 }]}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                  <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: "#0ECB81" }} />
                  <Text style={[styles.sectionTitle, { color: colors.mutedForeground }]}>{exchangeMeta.name.toUpperCase()} LIVE BALANCES</Text>
                </View>
                {binanceLoading && <ActivityIndicator size="small" color={colors.primary} />}
              </View>
              {binanceFetched && binanceBalances.length === 0 ? (
                <View style={{ marginHorizontal: 16, padding: 20, alignItems: "center", backgroundColor: colors.card, borderRadius: 16 }}>
                  <Text style={{ color: colors.mutedForeground, fontSize: 13, fontFamily: "Inter_400Regular" }}>No non-zero balances found on your Binance account.</Text>
                </View>
              ) : (
                <View style={[styles.assetList, { backgroundColor: colors.card, marginHorizontal: 16, borderRadius: 16 }]}>
                  {binanceBalances.map((b, index) => {
                    const lp = getPrice(b.asset);
                    const freeAmt = parseFloat(b.free);
                    const lockedAmt = parseFloat(b.locked);
                    const totalAmt = freeAmt + lockedAmt;
                    const usdVal = lp > 0 ? totalAmt * lp : 0;
                    return (
                      <View key={b.asset} style={[styles.assetItem, { borderBottomColor: colors.border }, index < binanceBalances.length - 1 && styles.assetBorder]}>
                        <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: colors.secondary, alignItems: "center", justifyContent: "center" }}>
                          <Text style={{ fontSize: 12, fontFamily: "Inter_700Bold", color: colors.foreground }}>{b.asset.slice(0, 3)}</Text>
                        </View>
                        <View style={{ flex: 1, gap: 3 }}>
                          <View style={styles.assetTopRow}>
                            <Text style={[styles.assetSymbol, { color: colors.foreground }]}>{b.asset}</Text>
                            <Text style={[styles.assetUsd, { color: colors.foreground }]}>
                              {hideBalance ? "••••" : usdVal > 0 ? `$${usdVal.toFixed(2)}` : "—"}
                            </Text>
                          </View>
                          <View style={styles.assetBottomRow}>
                            <Text style={[styles.assetBalance, { color: colors.mutedForeground }]}>
                              {hideBalance ? "•••" : `${freeAmt.toFixed(6)} free`}
                            </Text>
                            {lockedAmt > 0 && (
                              <Text style={{ fontSize: 11, fontFamily: "Inter_400Regular", color: "#F0B90B" }}>
                                {lockedAmt.toFixed(6)} locked
                              </Text>
                            )}
                          </View>
                        </View>
                      </View>
                    );
                  })}
                </View>
              )}
            </>
          )}

          {transactions.length > 0 && (
            <>
              <View style={[styles.sectionHeader, { marginTop: 16 }]}>
                <Text style={[styles.sectionTitle, { color: colors.mutedForeground }]}>RECENT ACTIVITY</Text>
                <TouchableOpacity>
                  <Text style={[styles.sectionAction, { color: colors.primary }]}>View All</Text>
                </TouchableOpacity>
              </View>
              <View style={[styles.txList, { backgroundColor: colors.card, marginHorizontal: 16, borderRadius: 16 }]}>
                {transactions.slice(0, 8).map((tx, index) => {
                  const typeConfig: Record<string, { icon: string; color: string }> = {
                    buy: { icon: "arrow-down-left", color: colors.success },
                    sell: { icon: "arrow-up-right", color: colors.destructive },
                    swap: { icon: "repeat", color: colors.primary },
                    stake: { icon: "lock", color: colors.primary },
                    unstake: { icon: "unlock", color: colors.mutedForeground },
                    earn: { icon: "percent", color: colors.primary },
                    deposit: { icon: "arrow-down", color: colors.success },
                    withdraw: { icon: "arrow-up", color: colors.destructive },
                  };
                  const cfg = typeConfig[tx.type] ?? { icon: "activity", color: colors.foreground };
                  return (
                    <View
                      key={tx.id}
                      style={[styles.txItem, { borderBottomColor: colors.border }, index < transactions.slice(0, 8).length - 1 && styles.txBorder]}
                    >
                      <View style={[styles.txIconBox, { backgroundColor: cfg.color + "18" }]}>
                        <Feather name={cfg.icon as any} size={16} color={cfg.color} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.txType, { color: colors.foreground }]}>
                          {tx.type.charAt(0).toUpperCase() + tx.type.slice(1)} {tx.symbol}
                        </Text>
                        <Text style={[styles.txDate, { color: colors.mutedForeground }]}>
                          {new Date(tx.timestamp).toLocaleDateString("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}
                        </Text>
                      </View>
                      <View style={{ alignItems: "flex-end" }}>
                        <Text style={[styles.txAmount, { color: colors.foreground }]}>{tx.amount.toFixed(4)}</Text>
                        <Text style={[styles.txUsd, { color: colors.mutedForeground }]}>${tx.usdValue.toFixed(2)}</Text>
                      </View>
                    </View>
                  );
                })}
              </View>
            </>
          )}
        </ScrollView>
      )}

      {/* Seed phrase modal */}
      <Modal visible={showSeed} animationType="fade" transparent onRequestClose={() => setShowSeed(false)}>
        <View style={styles.overlay}>
          <View style={[styles.seedModal, { backgroundColor: colors.card }]}>
            <View style={[styles.seedModalHeader, { borderBottomColor: colors.border }]}>
              <Text style={[styles.seedModalTitle, { color: colors.foreground }]}>Recovery Phrase</Text>
              <TouchableOpacity onPress={() => setShowSeed(false)}>
                <Feather name="x" size={20} color={colors.mutedForeground} />
              </TouchableOpacity>
            </View>
            <View style={[styles.seedWarning, { backgroundColor: colors.destructive + "12" }]}>
              <Feather name="alert-triangle" size={14} color={colors.destructive} />
              <Text style={[styles.seedWarningText, { color: colors.destructive }]}>Never share this phrase with anyone — ever.</Text>
            </View>
            <View style={styles.seedGrid}>
              {dexSeedPhrase.map((word, i) => (
                <View key={i} style={[styles.seedChip, { backgroundColor: colors.secondary }]}>
                  <Text style={[styles.seedNum, { color: colors.mutedForeground }]}>{i + 1}</Text>
                  <Text style={[styles.seedWordText, { color: colors.foreground }]}>{word}</Text>
                </View>
              ))}
            </View>
            <TouchableOpacity style={[styles.seedCloseBtn, { backgroundColor: colors.primary }]} onPress={() => setShowSeed(false)}>
              <Text style={[styles.seedCloseBtnText, { color: colors.primaryForeground }]}>Done</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Transfer modal */}
      <TransferModal
        visible={showTransfer}
        onClose={() => setShowTransfer(false)}
        onTransfer={handleTransfer}
        cexBalances={cexBalances}
        selected={transferSymbol}
        onSelect={setTransferSymbol}
      />

      {/* Deposit modal */}
      <DepositModal visible={showDeposit} onClose={() => setShowDeposit(false)} />

      {/* Withdraw modal */}
      <WithdrawModal visible={showWithdraw} onClose={() => setShowWithdraw(false)} cexBalances={cexBalances} />
    </View>
  );
}

function ActionButton({ icon, label, color, onPress }: { icon: string; label: string; color: string; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <TouchableOpacity style={styles.actionBtn} onPress={onPress} activeOpacity={0.7}>
      <View style={[styles.actionBtnCircle, { backgroundColor: color + "18" }]}>
        <Feather name={icon as any} size={20} color={color} />
      </View>
      <Text style={[styles.actionBtnLabel, { color: colors.mutedForeground }]}>{label}</Text>
    </TouchableOpacity>
  );
}

function TransferModal({ visible, onClose, onTransfer, cexBalances, selected, onSelect }: {
  visible: boolean;
  onClose: () => void;
  onTransfer: (symbol: string, amount: number) => void;
  cexBalances: any[];
  selected: string;
  onSelect: (s: string) => void;
}) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [amounts, setAmounts] = useState<Record<string, string>>({});
  const selectedBal = cexBalances.find((c) => c.symbol === selected);
  const amt = parseFloat(amounts[selected] ?? "") || 0;

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={[styles.transferContainer, { backgroundColor: colors.background, paddingBottom: insets.bottom + 20 }]}>
        <View style={[styles.transferHeader, { borderBottomColor: colors.border }]}>
          <TouchableOpacity onPress={onClose}>
            <Feather name="x" size={22} color={colors.foreground} />
          </TouchableOpacity>
          <Text style={[styles.transferTitle, { color: colors.foreground }]}>Move to DeFi Wallet</Text>
          <View style={{ width: 22 }} />
        </View>
        <ScrollView contentContainerStyle={{ padding: 20, gap: 16 }}>
          <Text style={[styles.transferLabel, { color: colors.mutedForeground }]}>Select Asset</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {cexBalances.filter((c) => c.balance > 0).map((coin) => (
              <TouchableOpacity
                key={coin.symbol}
                onPress={() => onSelect(coin.symbol)}
                style={[
                  styles.assetChip,
                  { backgroundColor: selected === coin.symbol ? colors.primary : colors.secondary,
                    borderColor: selected === coin.symbol ? colors.primary : colors.border },
                ]}
              >
                <View style={[styles.chipDot, { backgroundColor: coin.color }]} />
                <Text style={[styles.assetChipText, { color: selected === coin.symbol ? colors.primaryForeground : colors.foreground }]}>{coin.symbol}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          {selectedBal && (
            <View style={[styles.amountSection, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <View style={styles.amountHeader}>
                <Text style={[styles.transferLabel, { color: colors.mutedForeground }]}>Amount</Text>
                <TouchableOpacity onPress={() => setAmounts((p) => ({ ...p, [selected]: selectedBal.balance.toFixed(6) }))}>
                  <Text style={[styles.maxTag, { color: colors.primary }]}>MAX</Text>
                </TouchableOpacity>
              </View>
              <View style={styles.amountRow}>
                <CoinLogo logo={selectedBal.logo} color={selectedBal.color} size={36} />
                <View style={{ flex: 1, gap: 2 }}>
                  <TextInput
                    style={[styles.amountInput, { color: colors.foreground }]}
                    placeholder={`0.000000 ${selected}`}
                    placeholderTextColor={colors.mutedForeground}
                    value={amounts[selected] ?? ""}
                    onChangeText={(v) => setAmounts((p) => ({ ...p, [selected]: v }))}
                    keyboardType="decimal-pad"
                    autoFocus
                  />
                  <Text style={[styles.amountUsd, { color: colors.mutedForeground }]}>
                    ≈ ${(amt * (COIN_PRICES[selected] ?? 1)).toFixed(2)}
                  </Text>
                </View>
              </View>
              <View style={styles.quickBtns}>
                {["25%", "50%", "75%", "100%"].map((p) => (
                  <TouchableOpacity
                    key={p}
                    style={[styles.quickBtn, { backgroundColor: colors.secondary }]}
                    onPress={() => {
                      const frac = parseInt(p) / 100;
                      setAmounts((prev) => ({ ...prev, [selected]: (selectedBal.balance * frac).toFixed(6) }));
                    }}
                  >
                    <Text style={[styles.quickBtnText, { color: colors.mutedForeground }]}>{p}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              <Text style={[styles.availText, { color: colors.mutedForeground }]}>
                Available: {selectedBal.balance.toFixed(6)} {selected}
              </Text>
            </View>
          )}

          <TouchableOpacity
            style={[styles.confirmBtn, { backgroundColor: colors.primary }]}
            onPress={() => {
              const a = parseFloat(amounts[selected] ?? "") || 0;
              if (a > 0) onTransfer(selected, a);
            }}
            activeOpacity={0.85}
          >
            <Text style={[styles.confirmBtnText, { color: colors.primaryForeground }]}>Confirm Transfer</Text>
          </TouchableOpacity>
        </ScrollView>
      </View>
    </Modal>
  );
}

function DepositModal({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [selectedCoin, setSelectedCoin] = useState("BTC");
  const network = selectedCoin === "ETH" || selectedCoin === "MATIC" || selectedCoin === "ARB" || selectedCoin === "OP" ? "ERC-20" : selectedCoin === "BNB" ? "BEP-20" : selectedCoin === "SOL" ? "Solana" : "Native";
  const demoAddress = `0x${selectedCoin.padEnd(4, "0").slice(0, 4)}...f4A9c2B83e17dC05F3`;

  const coins = ["BTC", "ETH", "BNB", "SOL", "USDT", "USDC", "XRP", "ADA"];

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={[styles.transferContainer, { backgroundColor: colors.background, paddingBottom: insets.bottom + 20 }]}>
        <View style={[styles.transferHeader, { borderBottomColor: colors.border }]}>
          <TouchableOpacity onPress={onClose}>
            <Feather name="x" size={22} color={colors.foreground} />
          </TouchableOpacity>
          <Text style={[styles.transferTitle, { color: colors.foreground }]}>Deposit</Text>
          <View style={{ width: 22 }} />
        </View>
        <ScrollView contentContainerStyle={{ padding: 20, gap: 16 }}>
          <Text style={[styles.transferLabel, { color: colors.mutedForeground }]}>Select Asset</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {coins.map((sym) => (
              <TouchableOpacity
                key={sym}
                onPress={() => setSelectedCoin(sym)}
                style={[styles.assetChip, { backgroundColor: selectedCoin === sym ? colors.primary : colors.secondary, borderColor: selectedCoin === sym ? colors.primary : colors.border }]}
              >
                <Text style={[styles.assetChipText, { color: selectedCoin === sym ? colors.primaryForeground : colors.foreground }]}>{sym}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          <View style={[styles.amountSection, { backgroundColor: colors.card, borderColor: colors.border, gap: 12 }]}>
            <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
              <Text style={[styles.transferLabel, { color: colors.mutedForeground }]}>Network</Text>
              <Text style={[{ fontSize: 13, fontFamily: "Inter_600SemiBold", color: colors.foreground }]}>{network}</Text>
            </View>
            <View style={[{ backgroundColor: colors.secondary, borderRadius: 12, alignItems: "center", padding: 20, gap: 8 }]}>
              <View style={[{ width: 120, height: 120, backgroundColor: colors.border, borderRadius: 8, alignItems: "center", justifyContent: "center" }]}>
                <Feather name="grid" size={60} color={colors.mutedForeground} />
              </View>
              <Text style={[{ fontSize: 11, fontFamily: "Inter_400Regular", color: colors.mutedForeground }]}>QR Code</Text>
            </View>
            <View style={[{ backgroundColor: colors.secondary, borderRadius: 10, padding: 12, flexDirection: "row", alignItems: "center", gap: 8 }]}>
              <Text style={[{ flex: 1, fontSize: 12, fontFamily: "Inter_400Regular", color: colors.foreground }]} numberOfLines={1}>{demoAddress}</Text>
              <TouchableOpacity onPress={() => { Haptics.selectionAsync(); Alert.alert("Copied!", "Deposit address copied to clipboard."); }}>
                <Feather name="copy" size={16} color={colors.primary} />
              </TouchableOpacity>
            </View>
            <View style={[{ backgroundColor: colors.success + "12", borderRadius: 8, padding: 10, flexDirection: "row", gap: 8 }]}>
              <Feather name="info" size={13} color={colors.success} />
              <Text style={[{ flex: 1, fontSize: 12, fontFamily: "Inter_400Regular", color: colors.success }]}>
                Only send {selectedCoin} on the {network} network to this address.
              </Text>
            </View>
          </View>

          <TouchableOpacity style={[styles.confirmBtn, { backgroundColor: colors.primary }]} onPress={onClose} activeOpacity={0.85}>
            <Text style={[styles.confirmBtnText, { color: colors.primaryForeground }]}>Done</Text>
          </TouchableOpacity>
        </ScrollView>
      </View>
    </Modal>
  );
}

function WithdrawModal({ visible, onClose, cexBalances }: { visible: boolean; onClose: () => void; cexBalances: any[] }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { getPrice } = useLivePrice();
  const [selectedCoin, setSelectedCoin] = useState("BTC");
  const [amount, setAmount] = useState("");
  const [address, setAddress] = useState("");

  const coinBal = cexBalances.find((c) => c.symbol === selectedCoin);
  const numAmt = parseFloat(amount) || 0;
  const liveP = getPrice(selectedCoin);
  const price = liveP > 0 ? liveP : (COIN_PRICES[selectedCoin] ?? 1);
  const usdValue = numAmt * price;
  const coinsWithBalance = cexBalances.filter((c) => c.balance > 0);

  const handleWithdraw = () => {
    if (!address.trim()) { Alert.alert("Invalid Address", "Please enter a destination address."); return; }
    if (numAmt <= 0) { Alert.alert("Invalid Amount", "Please enter a valid amount."); return; }
    if (!coinBal || coinBal.balance < numAmt) { Alert.alert("Insufficient Balance", `You only have ${coinBal?.balance.toFixed(6) ?? 0} ${selectedCoin}.`); return; }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    Alert.alert("Withdrawal Submitted", `${numAmt} ${selectedCoin} ($${usdValue.toFixed(2)}) withdrawal request submitted. Estimated arrival: 10–30 minutes.`);
    setAmount("");
    setAddress("");
    onClose();
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={[styles.transferContainer, { backgroundColor: colors.background, paddingBottom: insets.bottom + 20 }]}>
        <View style={[styles.transferHeader, { borderBottomColor: colors.border }]}>
          <TouchableOpacity onPress={onClose}>
            <Feather name="x" size={22} color={colors.foreground} />
          </TouchableOpacity>
          <Text style={[styles.transferTitle, { color: colors.foreground }]}>Withdraw</Text>
          <View style={{ width: 22 }} />
        </View>
        <ScrollView contentContainerStyle={{ padding: 20, gap: 16 }}>
          <Text style={[styles.transferLabel, { color: colors.mutedForeground }]}>Select Asset</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {(coinsWithBalance.length > 0 ? coinsWithBalance : cexBalances.slice(0, 6)).map((coin) => (
              <TouchableOpacity
                key={coin.symbol}
                onPress={() => setSelectedCoin(coin.symbol)}
                style={[styles.assetChip, { backgroundColor: selectedCoin === coin.symbol ? colors.primary : colors.secondary, borderColor: selectedCoin === coin.symbol ? colors.primary : colors.border }]}
              >
                <View style={[styles.chipDot, { backgroundColor: coin.color }]} />
                <Text style={[styles.assetChipText, { color: selectedCoin === coin.symbol ? colors.primaryForeground : colors.foreground }]}>{coin.symbol}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          <View style={[styles.amountSection, { backgroundColor: colors.card, borderColor: colors.border, gap: 12 }]}>
            <Text style={[styles.transferLabel, { color: colors.mutedForeground }]}>Destination Address</Text>
            <TextInput
              style={[{ fontSize: 13, fontFamily: "Inter_400Regular", color: colors.foreground, backgroundColor: colors.secondary, borderRadius: 10, padding: 12, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border }]}
              placeholder={`${selectedCoin} wallet address`}
              placeholderTextColor={colors.mutedForeground}
              value={address}
              onChangeText={setAddress}
              autoCapitalize="none"
              autoCorrect={false}
            />
            <View style={styles.amountHeader}>
              <Text style={[styles.transferLabel, { color: colors.mutedForeground }]}>Amount</Text>
              <TouchableOpacity onPress={() => setAmount((coinBal?.balance ?? 0).toFixed(6))}>
                <Text style={[styles.maxTag, { color: colors.primary }]}>MAX</Text>
              </TouchableOpacity>
            </View>
            <TextInput
              style={[styles.amountInput, { color: colors.foreground }]}
              placeholder={`0.000000 ${selectedCoin}`}
              placeholderTextColor={colors.mutedForeground}
              value={amount}
              onChangeText={setAmount}
              keyboardType="decimal-pad"
            />
            <Text style={[styles.amountUsd, { color: colors.mutedForeground }]}>≈ ${usdValue.toFixed(2)}</Text>
            <Text style={[styles.availText, { color: colors.mutedForeground }]}>
              Available: {(coinBal?.balance ?? 0).toFixed(6)} {selectedCoin}
            </Text>
          </View>

          <TouchableOpacity style={[styles.confirmBtn, { backgroundColor: colors.primary }]} onPress={handleWithdraw} activeOpacity={0.85}>
            <Text style={[styles.confirmBtnText, { color: colors.primaryForeground }]}>Submit Withdrawal</Text>
          </TouchableOpacity>
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  topNav: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 20, paddingBottom: 12, borderBottomWidth: StyleSheet.hairlineWidth },
  navTitle: { fontSize: 24, fontFamily: "Inter_700Bold" },
  navActions: { flexDirection: "row", gap: 8 },
  navBtn: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center", position: "relative" },
  tabRow: { flexDirection: "row", borderBottomWidth: StyleSheet.hairlineWidth },
  tabBtn: { flex: 1, paddingVertical: 12, alignItems: "center", borderBottomWidth: 2 },
  tabInner: { flexDirection: "row", alignItems: "center", gap: 6 },
  tabText: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
  balanceCard: { padding: 20, gap: 16 },
  balanceCardTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" },
  balanceLabel: { fontSize: 12, fontFamily: "Inter_400Regular", marginBottom: 4 },
  balanceRow: { flexDirection: "row", alignItems: "center" },
  balanceValue: { fontSize: 30, fontFamily: "Inter_700Bold" },
  changeRow: { flexDirection: "row", alignItems: "center", gap: 5, marginTop: 4 },
  changeText: { fontSize: 12, fontFamily: "Inter_600SemiBold" },
  changeUsd: { fontSize: 12, fontFamily: "Inter_400Regular" },
  walletTypeBadge: { flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 20 },
  walletTypeText: { fontSize: 11, fontFamily: "Inter_600SemiBold" },
  liveBadge: { flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 10 },
  liveDotSmall: { width: 5, height: 5, borderRadius: 2.5 },
  liveBadgeText: { fontSize: 10, fontFamily: "Inter_600SemiBold" },
  actionRow: { flexDirection: "row", justifyContent: "space-around" },
  actionBtn: { alignItems: "center", gap: 6 },
  actionBtnCircle: { width: 46, height: 46, borderRadius: 23, alignItems: "center", justifyContent: "center" },
  actionBtnLabel: { fontSize: 11, fontFamily: "Inter_500Medium" },
  addressRow: { flexDirection: "row", alignItems: "center", gap: 8, padding: 10, borderRadius: 10 },
  addressText: { flex: 1, fontSize: 12, fontFamily: "Inter_500Medium" },
  dexBtnRow: { flexDirection: "row", gap: 10 },
  dexBtn: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingVertical: 12, borderRadius: 12 },
  dexBtnText: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
  allocationBar: { height: 6, flexDirection: "row", borderRadius: 3, overflow: "hidden", marginBottom: 8 },
  allocationSegment: { height: 6 },
  allocationLegend: { flexDirection: "row", alignItems: "center", gap: 12 },
  legendItem: { flexDirection: "row", alignItems: "center", gap: 4 },
  legendDot: { width: 7, height: 7, borderRadius: 3.5 },
  legendText: { fontSize: 11, fontFamily: "Inter_400Regular" },
  sectionHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 20, paddingTop: 16, paddingBottom: 8 },
  sectionTitle: { fontSize: 11, fontFamily: "Inter_600SemiBold", letterSpacing: 0.8 },
  sectionAction: { fontSize: 12, fontFamily: "Inter_600SemiBold" },
  assetList: { overflow: "hidden" },
  assetItem: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 14, paddingHorizontal: 16 },
  assetBorder: { borderBottomWidth: StyleSheet.hairlineWidth },
  assetTopRow: { flexDirection: "row", justifyContent: "space-between" },
  assetSymbol: { fontSize: 14, fontFamily: "Inter_600SemiBold" },
  assetUsd: { fontSize: 14, fontFamily: "Inter_600SemiBold" },
  assetBottomRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  assetBalance: { fontSize: 12, fontFamily: "Inter_400Regular" },
  assetRight: { flexDirection: "row", alignItems: "center", gap: 8 },
  assetPct: { fontSize: 11, fontFamily: "Inter_400Regular" },
  changePill: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 4 },
  changeVal: { fontSize: 11, fontFamily: "Inter_600SemiBold" },
  txList: { overflow: "hidden" },
  txItem: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 13, paddingHorizontal: 16 },
  txBorder: { borderBottomWidth: StyleSheet.hairlineWidth },
  txIconBox: { width: 38, height: 38, borderRadius: 19, alignItems: "center", justifyContent: "center" },
  txType: { fontSize: 13, fontFamily: "Inter_500Medium" },
  txDate: { fontSize: 11, fontFamily: "Inter_400Regular" },
  txAmount: { fontSize: 13, fontFamily: "Inter_600SemiBold", textAlign: "right" },
  txUsd: { fontSize: 11, fontFamily: "Inter_400Regular" },
  emptyState: { alignItems: "center", paddingVertical: 48, gap: 10 },
  emptyTitle: { fontSize: 16, fontFamily: "Inter_600SemiBold" },
  emptyText: { fontSize: 13, fontFamily: "Inter_400Regular", textAlign: "center", paddingHorizontal: 32, lineHeight: 20 },
  overlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.75)", justifyContent: "center", alignItems: "center", padding: 20 },
  seedModal: { width: "100%", borderRadius: 20, overflow: "hidden" },
  seedModalHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", padding: 16, borderBottomWidth: StyleSheet.hairlineWidth },
  seedModalTitle: { fontSize: 16, fontFamily: "Inter_700Bold" },
  seedWarning: { flexDirection: "row", alignItems: "center", gap: 8, margin: 16, padding: 12, borderRadius: 10 },
  seedWarningText: { flex: 1, fontSize: 12, fontFamily: "Inter_600SemiBold" },
  seedGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8, padding: 16, paddingTop: 0 },
  seedChip: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8, minWidth: "30%", flex: 1 },
  seedNum: { fontSize: 10, fontFamily: "Inter_400Regular", minWidth: 14 },
  seedWordText: { fontSize: 14, fontFamily: "Inter_600SemiBold" },
  seedCloseBtn: { margin: 16, marginTop: 0, padding: 15, borderRadius: 12, alignItems: "center" },
  seedCloseBtnText: { fontSize: 15, fontFamily: "Inter_700Bold" },
  transferContainer: { flex: 1 },
  transferHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: 16, borderBottomWidth: StyleSheet.hairlineWidth },
  transferTitle: { fontSize: 16, fontFamily: "Inter_700Bold" },
  transferLabel: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
  amountSection: { borderRadius: 16, borderWidth: 1, padding: 16, gap: 12 },
  amountHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  maxTag: { fontSize: 12, fontFamily: "Inter_700Bold" },
  amountRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  amountInput: { fontSize: 18, fontFamily: "Inter_600SemiBold" },
  amountUsd: { fontSize: 12, fontFamily: "Inter_400Regular" },
  quickBtns: { flexDirection: "row", gap: 8 },
  quickBtn: { flex: 1, paddingVertical: 7, borderRadius: 6, alignItems: "center" },
  quickBtnText: { fontSize: 12, fontFamily: "Inter_600SemiBold" },
  availText: { fontSize: 12, fontFamily: "Inter_400Regular" },
  confirmBtn: { padding: 16, borderRadius: 14, alignItems: "center" },
  confirmBtnText: { fontSize: 16, fontFamily: "Inter_700Bold" },
  assetChip: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 14, paddingVertical: 9, borderRadius: 20, borderWidth: 1 },
  chipDot: { width: 8, height: 8, borderRadius: 4 },
  assetChipText: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
  avatarCircle: { width: 30, height: 30, borderRadius: 15, alignItems: "center", justifyContent: "center" },
  avatarText: { fontSize: 13, fontFamily: "Inter_700Bold", color: "#fff" },
  signInBadge: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 12 },
  signInText: { fontSize: 12, fontFamily: "Inter_600SemiBold" },
  badge: { position: "absolute", top: -3, right: -3, minWidth: 15, height: 15, borderRadius: 8, alignItems: "center", justifyContent: "center", paddingHorizontal: 2 },
  badgeText: { fontSize: 9, fontFamily: "Inter_700Bold", color: "#fff" },
});
