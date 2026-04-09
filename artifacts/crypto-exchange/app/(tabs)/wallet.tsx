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
import { useUserWallet } from "@/context/UserWalletContext";
import type { DepositNetwork, DepositAddress } from "@/context/UserWalletContext";
import * as Clipboard from "expo-clipboard";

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
  const [assetSearch, setAssetSearch] = useState("");
  // Deposit modal state
  const [depositCoin, setDepositCoin] = useState("");
  const [depositNetworks, setDepositNetworks] = useState<DepositNetwork[]>([]);
  const [depositNetwork, setDepositNetwork] = useState("");
  const [depositAddr, setDepositAddr] = useState<DepositAddress | null>(null);
  const [depositLoading, setDepositLoading] = useState(false);
  const [depositStep, setDepositStep] = useState<"coin" | "network" | "address">("coin");

  const COIN_COLORS: Record<string, string> = {
    BTC: "#F7931A", ETH: "#627EEA", BNB: "#F0B90B", USDT: "#26A17B", USDC: "#2775CA",
    SOL: "#9945FF", XRP: "#346AA9", ADA: "#0033AD", DOGE: "#C3A634", AVAX: "#E84142",
    TRX: "#EF0027", DOT: "#E6007A", MATIC: "#8247E5", LINK: "#2A5ADA", LTC: "#BFBBBB",
    ATOM: "#6F7390", UNI: "#FF007A", NEAR: "#00C08B", ARB: "#28A0F0", OP: "#FF0420",
    APT: "#00BCD4", SUI: "#4CA3FF", INJ: "#00A3FF", BUSD: "#F0B90B",
  };
  const COIN_NAMES: Record<string, string> = {
    BTC: "Bitcoin", ETH: "Ethereum", BNB: "BNB", SOL: "Solana", XRP: "XRP",
    ADA: "Cardano", DOGE: "Dogecoin", AVAX: "Avalanche", USDT: "Tether",
    USDC: "USD Coin", TRX: "TRON", DOT: "Polkadot", MATIC: "Polygon",
    LINK: "Chainlink", LTC: "Litecoin", ATOM: "Cosmos", UNI: "Uniswap",
  };

  const {
    balances: userBalances,
    loading: walletLoading,
    fetchBalances,
    getDepositNetworks,
    getDepositAddress,
    submitDepositRequest,
  } = useUserWallet();

  useFocusEffect(useCallback(() => {
    if (user) fetchBalances();
  }, [user, fetchBalances]));

  // All supported CEX coins — always shown even at zero balance
  const ALL_CEX_COINS = [
    "BTC","ETH","BNB","SOL","USDT","USDC","XRP","ADA","DOGE","AVAX",
    "TRX","LTC","MATIC","LINK","ATOM",
  ];

  // CEX: merge DB balances with full coin list so every coin is visible
  const cexSource = ALL_CEX_COINS.map((sym) => {
    const dbRow = userBalances.find((b) => b.coin === sym);
    const total = dbRow ? dbRow.available + dbRow.locked : 0;
    const locked = dbRow ? dbRow.locked : 0;
    const lp = getPrice(sym);
    const usdValue = lp > 0 ? total * lp : 0;
    const color = COIN_COLORS[sym] ?? "#848E9C";
    return { symbol: sym, name: COIN_NAMES[sym] ?? sym, balance: total, usdValue, change24h: 0, color, logo: "", locked, price: lp };
  }).sort((a, b) => {
    // Coins with balance come first, sorted by USD value; zero-balance coins below sorted by symbol
    if (a.balance > 0 && b.balance === 0) return -1;
    if (a.balance === 0 && b.balance > 0) return 1;
    return b.usdValue - a.usdValue;
  });

  const liveCexTotal = cexSource.reduce((s, a) => s + a.usdValue, 0);

  // DEX (paper/DeFi) balances
  const liveDexTotal = dexBalances.reduce((sum, coin) => {
    const lp = getPrice(coin.symbol);
    const price = lp > 0 ? lp : (coin.balance > 0 ? coin.usdValue / coin.balance : 0);
    return sum + coin.balance * price;
  }, 0) || totalDexUsd;
  const enrichedDex = dexBalances.map((coin) => {
    const lp = getPrice(coin.symbol);
    if (lp <= 0 || coin.balance <= 0) return coin;
    return { ...coin, usdValue: coin.balance * lp };
  });
  const dexSource = [...enrichedDex].filter((c) => c.balance > 0).sort((a, b) => b.usdValue - a.usdValue);

  const rawBalances = activeTab === "CEX" ? cexSource : dexSource;
  const balances = assetSearch.trim()
    ? rawBalances.filter((c) =>
        c.symbol.toLowerCase().includes(assetSearch.toLowerCase()) ||
        (c.name ?? "").toLowerCase().includes(assetSearch.toLowerCase())
      )
    : rawBalances;

  const totalUsd = activeTab === "CEX" ? liveCexTotal : liveDexTotal;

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
          <TouchableOpacity style={[styles.navBtn, { backgroundColor: colors.secondary }]} onPress={() => { setDepositStep("coin"); setDepositCoin(""); setDepositAddr(null); setShowDeposit(true); }}>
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
                  {activeTab === "CEX" && walletLoading ? (
                    <ActivityIndicator color={colors.primary} size="small" style={{ marginTop: 4 }} />
                  ) : (
                    <Text style={[styles.balanceValue, { color: colors.foreground }]}>
                      {hideBalance ? "••••••" : !user && activeTab === "CEX" ? "$0.00" : `$${totalUsd.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
                    </Text>
                  )}
                  <TouchableOpacity onPress={() => setHideBalance(!hideBalance)} style={{ marginLeft: 8 }}>
                    <Feather name={hideBalance ? "eye-off" : "eye"} size={16} color={colors.mutedForeground} />
                  </TouchableOpacity>
                </View>
                {!hideBalance && activeTab === "CEX" && !user && (
                  <Text style={{ fontSize: 12, fontFamily: "Inter_400Regular", color: colors.mutedForeground, marginTop: 4 }}>
                    Sign in to view your balance
                  </Text>
                )}
              </View>
              <View style={{ alignItems: "flex-end", gap: 6 }}>
                {activeTab === "CEX" ? (
                  <View style={[styles.walletTypeBadge, { backgroundColor: colors.primary + "20" }]}>
                    <Feather name="server" size={13} color={colors.primary} />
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
                <ActionButton icon="arrow-down-circle" label="Deposit" color={colors.success} onPress={() => { setDepositStep("coin"); setDepositCoin(""); setDepositAddr(null); setShowDeposit(true); }} />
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

          {/* Asset Search */}
          <View style={[styles.searchBar, { backgroundColor: colors.card, borderColor: colors.border, marginHorizontal: 16, marginBottom: 4 }]}>
            <Feather name="search" size={15} color={colors.mutedForeground} />
            <TextInput
              style={[styles.searchInput, { color: colors.foreground }]}
              placeholder="Search currency…"
              placeholderTextColor={colors.mutedForeground}
              value={assetSearch}
              onChangeText={setAssetSearch}
              autoCapitalize="none"
              autoCorrect={false}
              clearButtonMode="while-editing"
            />
            {assetSearch.length > 0 && (
              <TouchableOpacity onPress={() => setAssetSearch("")}>
                <Feather name="x-circle" size={15} color={colors.mutedForeground} />
              </TouchableOpacity>
            )}
          </View>

          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: colors.mutedForeground }]}>
              {activeTab === "CEX"
                ? `ASSETS · ${cexSource.filter(c => c.balance > 0).length > 0 ? `${cexSource.filter(c => c.balance > 0).length} funded` : assetSearch ? `${balances.length}` : `${cexSource.length} supported`}`
                : `TOKENS · ${dexSource.length}`}
            </Text>
            <TouchableOpacity>
              <Text style={[styles.sectionAction, { color: colors.primary }]}>Manage</Text>
            </TouchableOpacity>
          </View>

          {activeTab === "CEX" && walletLoading && userBalances.length === 0 ? (
            <View style={styles.emptyState}>
              <ActivityIndicator color={colors.primary} size="large" />
            </View>
          ) : activeTab === "CEX" && !user ? (
            <View style={styles.emptyState}>
              <View style={{ width: 72, height: 72, borderRadius: 36, backgroundColor: colors.card, alignItems: "center", justifyContent: "center", marginBottom: 8 }}>
                <Feather name="user" size={32} color={colors.mutedForeground} />
              </View>
              <Text style={[styles.emptyTitle, { color: colors.foreground }]}>Sign in to view balance</Text>
              <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>
                Create an account or sign in to deposit funds and start trading.
              </Text>
              <TouchableOpacity
                style={[styles.emptyBtn, { backgroundColor: colors.primary }]}
                onPress={() => router.push("/auth")}
                activeOpacity={0.88}
              >
                <Feather name="user" size={14} color={colors.primaryForeground} />
                <Text style={[styles.emptyBtnText, { color: colors.primaryForeground }]}>Sign In / Register</Text>
              </TouchableOpacity>
            </View>
          ) : balances.length === 0 ? (
            <View style={styles.emptyState}>
              <View style={{ width: 72, height: 72, borderRadius: 36, backgroundColor: colors.card, alignItems: "center", justifyContent: "center", marginBottom: 8 }}>
                <Feather name="search" size={32} color={colors.mutedForeground} />
              </View>
              <Text style={[styles.emptyTitle, { color: colors.foreground }]}>No results</Text>
              <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>No currency matches "{assetSearch}"</Text>
            </View>
          ) : activeTab === "DEX" && dexSource.length === 0 && !assetSearch ? (
            <View style={styles.emptyState}>
              <View style={{ width: 72, height: 72, borderRadius: 36, backgroundColor: colors.card, alignItems: "center", justifyContent: "center", marginBottom: 8 }}>
                <Feather name="database" size={32} color={colors.mutedForeground} />
              </View>
              <Text style={[styles.emptyTitle, { color: colors.foreground }]}>No tokens yet</Text>
              <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>Move assets from your exchange wallet to get started.</Text>
            </View>
          ) : (
            <View style={[styles.assetList, { backgroundColor: colors.card, marginHorizontal: 16, borderRadius: 16 }]}>
              {balances.map((coin, index) => {
                const hasBalance = coin.balance > 0;
                const coinPrice = (coin as any).price ?? 0;
                const fmtPrice = coinPrice > 0
                  ? coinPrice >= 1
                    ? `$${coinPrice.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                    : `$${coinPrice.toFixed(6)}`
                  : "—";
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
                        <View>
                          <Text style={[styles.assetSymbol, { color: colors.foreground }]}>{coin.symbol}</Text>
                          <Text style={[styles.assetBalance, { color: colors.mutedForeground }]}>{coin.name}</Text>
                        </View>
                        <View style={{ alignItems: "flex-end", gap: 2 }}>
                          <Text style={[styles.assetUsd, { color: colors.foreground }]}>
                            {hideBalance
                              ? "••••"
                              : hasBalance
                                ? `$${coin.usdValue.toFixed(2)}`
                                : fmtPrice}
                          </Text>
                          <Text style={[styles.assetBalance, { color: hasBalance ? colors.mutedForeground : colors.mutedForeground + "80" }]}>
                            {hideBalance
                              ? "•••"
                              : hasBalance
                                ? `${coin.balance.toFixed(coin.balance > 100 ? 4 : 6)} ${coin.symbol}`
                                : "0.00"}
                          </Text>
                        </View>
                      </View>
                      {hasBalance && (
                        <View style={[styles.priceRow, { borderTopColor: colors.border + "60" }]}>
                          <Text style={[styles.assetPct, { color: colors.mutedForeground }]}>Price: {fmtPrice}</Text>
                          <Text style={[styles.assetPct, { color: colors.mutedForeground }]}>
                            Value: ${coin.usdValue.toFixed(2)}
                          </Text>
                        </View>
                      )}
                    </View>
                  </View>
                );
              })}
            </View>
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
      <DepositModal
        visible={showDeposit}
        step={depositStep}
        selectedCoin={depositCoin}
        selectedNetwork={depositNetwork}
        networks={depositNetworks}
        address={depositAddr}
        loading={depositLoading}
        onSelectCoin={async (coin) => {
          setDepositCoin(coin);
          setDepositAddr(null);
          setDepositNetworks([]);
          setDepositLoading(true);
          setDepositStep("network");
          const nets = await getDepositNetworks(coin);
          setDepositNetworks(nets);
          setDepositLoading(false);
          if (nets.length === 1) {
            setDepositNetwork(nets[0].network);
            const addr = await getDepositAddress(coin, nets[0].network);
            setDepositAddr(addr);
            setDepositStep("address");
          }
        }}
        onSelectNetwork={async (net) => {
          setDepositNetwork(net);
          setDepositLoading(true);
          const addr = await getDepositAddress(depositCoin, net);
          setDepositAddr(addr);
          setDepositLoading(false);
          setDepositStep("address");
        }}
        onBack={() => {
          if (depositStep === "address") setDepositStep("network");
          else if (depositStep === "network") setDepositStep("coin");
          else { setShowDeposit(false); }
        }}
        onDone={() => setShowDeposit(false)}
      />

      {/* Withdraw modal */}
      <WithdrawModal visible={showWithdraw} onClose={() => setShowWithdraw(false)} />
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

const DEPOSIT_COINS = ["BTC","ETH","BNB","SOL","USDT","USDC","XRP","ADA","DOGE","AVAX","TRX","LTC","MATIC","LINK","ATOM"];
const DEP_COLORS: Record<string,string> = {
  BTC:"#F7931A",ETH:"#627EEA",BNB:"#F0B90B",SOL:"#9945FF",USDT:"#26A17B",USDC:"#2775CA",
  XRP:"#346AA9",ADA:"#0033AD",DOGE:"#C3A634",AVAX:"#E84142",TRX:"#EF0027",LTC:"#BFBBBB",
  MATIC:"#8247E5",LINK:"#2A5ADA",ATOM:"#6F7390",
};

function DepositModal({ visible, step, selectedCoin, selectedNetwork, networks, address, loading, onSelectCoin, onSelectNetwork, onBack, onDone }: {
  visible: boolean;
  step: "coin" | "network" | "address";
  selectedCoin: string;
  selectedNetwork: string;
  networks: any[];
  address: any;
  loading: boolean;
  onSelectCoin: (c: string) => void;
  onSelectNetwork: (n: string) => void;
  onBack: () => void;
  onDone: () => void;
}) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [copied, setCopied] = useState(false);

  const copyAddress = async () => {
    if (!address?.address) return;
    await Clipboard.setStringAsync(address.address);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const stepTitle = step === "coin" ? "Select Coin" : step === "network" ? "Select Network" : "Deposit Address";

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onBack}>
      <View style={[styles.transferContainer, { backgroundColor: colors.background, paddingBottom: insets.bottom + 20 }]}>
        <View style={[styles.transferHeader, { borderBottomColor: colors.border }]}>
          <TouchableOpacity onPress={onBack}>
            <Feather name={step === "coin" ? "x" : "arrow-left"} size={22} color={colors.foreground} />
          </TouchableOpacity>
          <Text style={[styles.transferTitle, { color: colors.foreground }]}>{stepTitle}</Text>
          <View style={{ width: 22 }} />
        </View>

        {loading ? (
          <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={{ marginTop: 12, fontSize: 13, fontFamily: "Inter_400Regular", color: colors.mutedForeground }}>
              Loading…
            </Text>
          </View>
        ) : step === "coin" ? (
          <ScrollView contentContainerStyle={{ padding: 16, gap: 8 }}>
            <Text style={[styles.transferLabel, { color: colors.mutedForeground, paddingHorizontal: 4, marginBottom: 4 }]}>
              Choose the crypto you want to deposit
            </Text>
            {DEPOSIT_COINS.map((sym) => (
              <TouchableOpacity
                key={sym}
                onPress={() => onSelectCoin(sym)}
                style={[styles.depositCoinRow, { backgroundColor: colors.card, borderColor: colors.border }]}
                activeOpacity={0.8}
              >
                <View style={[styles.depositCoinIcon, { backgroundColor: (DEP_COLORS[sym] ?? "#848E9C") + "22" }]}>
                  <Text style={{ fontSize: 14, fontFamily: "Inter_700Bold", color: DEP_COLORS[sym] ?? "#848E9C" }}>{sym.slice(0,3)}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 14, fontFamily: "Inter_600SemiBold", color: colors.foreground }}>{sym}</Text>
                </View>
                <Feather name="chevron-right" size={16} color={colors.mutedForeground} />
              </TouchableOpacity>
            ))}
          </ScrollView>
        ) : step === "network" ? (
          <ScrollView contentContainerStyle={{ padding: 16, gap: 8 }}>
            <Text style={[styles.transferLabel, { color: colors.mutedForeground, paddingHorizontal: 4, marginBottom: 4 }]}>
              Select the {selectedCoin} network
            </Text>
            {networks.length === 0 ? (
              <View style={{ alignItems: "center", paddingVertical: 40, gap: 12 }}>
                <Feather name="alert-circle" size={40} color={colors.border} />
                <Text style={{ fontSize: 14, fontFamily: "Inter_600SemiBold", color: colors.foreground }}>Not supported yet</Text>
                <Text style={{ fontSize: 13, fontFamily: "Inter_400Regular", color: colors.mutedForeground, textAlign: "center" }}>
                  {selectedCoin} deposits are not available yet. Please contact support.
                </Text>
              </View>
            ) : (
              networks.map((n) => (
                <TouchableOpacity
                  key={n.network}
                  onPress={() => onSelectNetwork(n.network)}
                  style={[styles.depositCoinRow, { backgroundColor: colors.card, borderColor: colors.border }]}
                  activeOpacity={0.8}
                >
                  <View style={[styles.depositCoinIcon, { backgroundColor: colors.secondary }]}>
                    <Feather name="layers" size={18} color={colors.mutedForeground} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 14, fontFamily: "Inter_600SemiBold", color: colors.foreground }}>{n.label ?? n.network}</Text>
                    <Text style={{ fontSize: 12, fontFamily: "Inter_400Regular", color: colors.mutedForeground }}>{n.network}</Text>
                  </View>
                  <Feather name="chevron-right" size={16} color={colors.mutedForeground} />
                </TouchableOpacity>
              ))
            )}
          </ScrollView>
        ) : (
          <ScrollView contentContainerStyle={{ padding: 16, gap: 16 }}>
            {address ? (
              <>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: colors.card, borderRadius: 12, padding: 12 }}>
                  <View style={[{ width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" }, { backgroundColor: (DEP_COLORS[selectedCoin] ?? "#848E9C") + "22" }]}>
                    <Text style={{ fontSize: 13, fontFamily: "Inter_700Bold", color: DEP_COLORS[selectedCoin] ?? "#848E9C" }}>{selectedCoin}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 13, fontFamily: "Inter_600SemiBold", color: colors.foreground }}>{selectedCoin} Deposit</Text>
                    <Text style={{ fontSize: 11, fontFamily: "Inter_400Regular", color: colors.mutedForeground }}>
                      Network: {address.label ?? selectedNetwork}
                    </Text>
                  </View>
                </View>

                <View style={{ backgroundColor: colors.card, borderRadius: 14, padding: 16, gap: 12 }}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                    <Text style={{ fontSize: 11, fontFamily: "Inter_600SemiBold", color: colors.mutedForeground, letterSpacing: 0.6, flex: 1 }}>YOUR UNIQUE DEPOSIT ADDRESS</Text>
                    <View style={{ backgroundColor: "#0ECB8118", borderRadius: 6, paddingHorizontal: 8, paddingVertical: 2 }}>
                      <Text style={{ fontSize: 10, fontFamily: "Inter_600SemiBold", color: "#0ECB81" }}>Unique to you</Text>
                    </View>
                  </View>
                  <View style={{ backgroundColor: colors.secondary, borderRadius: 10, padding: 14, flexDirection: "row", alignItems: "center", gap: 10 }}>
                    <Text style={{ flex: 1, fontSize: 13, fontFamily: "Inter_400Regular", color: colors.foreground }}>{address.address}</Text>
                    <TouchableOpacity onPress={copyAddress} activeOpacity={0.7}>
                      <Feather name={copied ? "check" : "copy"} size={18} color={copied ? colors.success : colors.primary} />
                    </TouchableOpacity>
                  </View>
                  {address.memo ? (
                    <>
                      <Text style={{ fontSize: 11, fontFamily: "Inter_600SemiBold", color: colors.mutedForeground, letterSpacing: 0.6 }}>MEMO / TAG (REQUIRED)</Text>
                      <View style={{ backgroundColor: colors.secondary, borderRadius: 10, padding: 12, flexDirection: "row", alignItems: "center", gap: 10 }}>
                        <Text style={{ flex: 1, fontSize: 13, fontFamily: "Inter_600SemiBold", color: "#F0B90B" }}>{address.memo}</Text>
                        <TouchableOpacity onPress={async () => { await Clipboard.setStringAsync(address.memo); Haptics.selectionAsync(); }} activeOpacity={0.7}>
                          <Feather name="copy" size={16} color={colors.primary} />
                        </TouchableOpacity>
                      </View>
                    </>
                  ) : null}
                </View>

                <View style={{ backgroundColor: "#F0B90B12", borderRadius: 10, padding: 12, flexDirection: "row", gap: 8 }}>
                  <Feather name="alert-triangle" size={14} color="#F0B90B" style={{ marginTop: 1 }} />
                  <Text style={{ flex: 1, fontSize: 12, fontFamily: "Inter_400Regular", color: "#F0B90B", lineHeight: 18 }}>
                    Only send {selectedCoin} on the {address.label ?? selectedNetwork} network. Sending on the wrong network may result in permanent loss.
                  </Text>
                </View>

                <View style={{ backgroundColor: colors.card, borderRadius: 12, padding: 14, gap: 6 }}>
                  <Text style={{ fontSize: 12, fontFamily: "Inter_600SemiBold", color: colors.foreground }}>How it works:</Text>
                  <Text style={{ fontSize: 12, fontFamily: "Inter_400Regular", color: colors.mutedForeground, lineHeight: 18 }}>
                    This address is exclusively yours. When you send {selectedCoin} to it, our system detects the deposit and credits your account automatically. Allow 1–3 network confirmations (usually under 30 min).
                  </Text>
                </View>

                <TouchableOpacity style={[styles.confirmBtn, { backgroundColor: colors.primary }]} onPress={onDone} activeOpacity={0.85}>
                  <Text style={[styles.confirmBtnText, { color: colors.primaryForeground }]}>Done</Text>
                </TouchableOpacity>
              </>
            ) : (
              <View style={{ alignItems: "center", paddingVertical: 40, gap: 12 }}>
                <Feather name="alert-circle" size={40} color={colors.border} />
                <Text style={{ fontSize: 14, fontFamily: "Inter_600SemiBold", color: colors.foreground }}>Failed to load address</Text>
                <Text style={{ fontSize: 13, fontFamily: "Inter_400Regular", color: colors.mutedForeground, textAlign: "center", paddingHorizontal: 20 }}>
                  Could not retrieve your {selectedCoin} deposit address. Please try again or contact support.
                </Text>
              </View>
            )}
          </ScrollView>
        )}
      </View>
    </Modal>
  );
}

function WithdrawModal({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { getPrice } = useLivePrice();
  const { balances: userBalances, submitWithdrawal } = useUserWallet();
  const [selectedCoin, setSelectedCoin] = useState("BTC");
  const [amount, setAmount] = useState("");
  const [address, setAddress] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const coinsWithBalance = userBalances.filter((c) => c.available > 0);
  const coinBal = userBalances.find((c) => c.coin === selectedCoin);
  const numAmt = parseFloat(amount) || 0;
  const liveP = getPrice(selectedCoin);
  const price = liveP > 0 ? liveP : (COIN_PRICES[selectedCoin] ?? 1);
  const usdValue = numAmt * price;
  const available = coinBal?.available ?? 0;

  const handleWithdraw = async () => {
    if (!address.trim()) { Alert.alert("Invalid Address", "Please enter a destination address."); return; }
    if (numAmt <= 0) { Alert.alert("Invalid Amount", "Please enter a valid amount."); return; }
    if (available < numAmt) { Alert.alert("Insufficient Balance", `You only have ${available.toFixed(6)} ${selectedCoin}.`); return; }
    setSubmitting(true);
    try {
      await submitWithdrawal({ coin: selectedCoin, network: "Native", amount: numAmt, toAddress: address.trim() });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      Alert.alert("Withdrawal Submitted", `${numAmt} ${selectedCoin} withdrawal request submitted. It will be processed and sent to your address within 24 hours.`);
      setAmount("");
      setAddress("");
      onClose();
    } catch (e: any) {
      Alert.alert("Error", e.message ?? "Failed to submit withdrawal. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const displayCoins: { coin: string; available: number }[] = coinsWithBalance.length > 0
    ? coinsWithBalance.map((c) => ({ coin: c.coin, available: c.available }))
    : DEPOSIT_COINS.slice(0, 6).map((sym) => ({ coin: sym, available: 0 }));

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
            {displayCoins.map((coin) => (
              <TouchableOpacity
                key={coin.coin}
                onPress={() => setSelectedCoin(coin.coin)}
                style={[styles.assetChip, { backgroundColor: selectedCoin === coin.coin ? colors.primary : colors.secondary, borderColor: selectedCoin === coin.coin ? colors.primary : colors.border }]}
              >
                <View style={[styles.chipDot, { backgroundColor: DEP_COLORS[coin.coin] ?? "#848E9C" }]} />
                <Text style={[styles.assetChipText, { color: selectedCoin === coin.coin ? colors.primaryForeground : colors.foreground }]}>{coin.coin}</Text>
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
              <TouchableOpacity onPress={() => setAmount(available.toFixed(6))}>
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
              Available: {available.toFixed(6)} {selectedCoin}
            </Text>
          </View>

          <TouchableOpacity
            style={[styles.confirmBtn, { backgroundColor: submitting ? colors.border : colors.primary }]}
            onPress={handleWithdraw}
            activeOpacity={0.85}
            disabled={submitting}
          >
            {submitting ? <ActivityIndicator size="small" color={colors.primaryForeground} /> : (
              <Text style={[styles.confirmBtnText, { color: colors.primaryForeground }]}>Submit Withdrawal</Text>
            )}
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
  searchBar: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 12, paddingVertical: 10, borderRadius: 12, borderWidth: StyleSheet.hairlineWidth, marginTop: 8 },
  searchInput: { flex: 1, fontSize: 14, fontFamily: "Inter_400Regular" },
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
  priceRow: { flexDirection: "row", justifyContent: "space-between", paddingTop: 4, marginTop: 2, borderTopWidth: StyleSheet.hairlineWidth },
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
  emptyBtn: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 24, paddingVertical: 12, borderRadius: 12, marginTop: 8 },
  emptyBtnText: { fontSize: 14, fontFamily: "Inter_600SemiBold" },
  depositCoinRow: { flexDirection: "row", alignItems: "center", gap: 12, padding: 14, borderRadius: 14, borderWidth: StyleSheet.hairlineWidth },
  depositCoinIcon: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center" },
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
