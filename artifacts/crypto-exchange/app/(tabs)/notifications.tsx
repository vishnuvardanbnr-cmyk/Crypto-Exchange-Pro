import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import React, { useState } from "react";
import {
  Alert,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "@/context/ThemeContext";
import { useNotifications, NotifType, AppNotification } from "@/context/NotificationsContext";

const TYPE_FILTERS: Array<NotifType | "all"> = ["all", "trade", "price", "staking", "system", "security", "promo"];

const TYPE_META: Record<NotifType, { icon: string; color: string; label: string }> = {
  trade: { icon: "trending-up", color: "#00C087", label: "Trades" },
  price: { icon: "bar-chart-2", color: "#F0B90B", label: "Price" },
  staking: { icon: "percent", color: "#9945FF", label: "Staking" },
  system: { icon: "info", color: "#628EEA", label: "System" },
  security: { icon: "shield", color: "#FF4B4B", label: "Security" },
  promo: { icon: "gift", color: "#F7931A", label: "Promos" },
};

function timeAgo(ts: number): string {
  const diff = (Date.now() - ts) / 1000;
  if (diff < 60) return "just now";
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  if (diff < 604800) return `${Math.floor(diff / 86400)}d ago`;
  return new Date(ts).toLocaleDateString();
}

function NotifCard({ notif, onRead, onDelete }: { notif: AppNotification; onRead: () => void; onDelete: () => void }) {
  const { colors } = useTheme();
  const meta = TYPE_META[notif.type];
  const iconName = (notif.icon ?? meta.icon) as any;

  return (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: notif.read ? colors.border : colors.primary + "44" }]}>
      {!notif.read && <View style={[styles.unreadDot, { backgroundColor: colors.primary }]} />}
      <TouchableOpacity
        style={{ flex: 1, flexDirection: "row", alignItems: "flex-start", gap: 12 }}
        onPress={() => { onRead(); Haptics.selectionAsync(); }}
        activeOpacity={0.8}
      >
        <View style={[styles.iconWrap, { backgroundColor: meta.color + "18" }]}>
          <Feather name={iconName} size={20} color={meta.color} />
        </View>
        <View style={{ flex: 1, gap: 3 }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" }}>
            <Text style={[styles.cardTitle, { color: colors.foreground, fontFamily: notif.read ? "Inter_500Medium" : "Inter_700Bold" }]} numberOfLines={1}>
              {notif.title}
            </Text>
            <Text style={[styles.timeText, { color: colors.mutedForeground }]}>{timeAgo(notif.timestamp)}</Text>
          </View>
          <Text style={[styles.cardBody, { color: colors.mutedForeground }]} numberOfLines={2}>{notif.body}</Text>
          <View style={[styles.typeBadge, { backgroundColor: meta.color + "18" }]}>
            <Text style={[styles.typeText, { color: meta.color }]}>{meta.label}</Text>
          </View>
        </View>
      </TouchableOpacity>
      <TouchableOpacity
        onPress={() => { onDelete(); Haptics.selectionAsync(); }}
        style={styles.deleteBtn}
        hitSlop={{ top: 12, right: 12, bottom: 12, left: 12 }}
        accessibilityRole="button"
        accessibilityLabel="Dismiss notification"
      >
        <Feather name="x" size={15} color={colors.mutedForeground} />
      </TouchableOpacity>
    </View>
  );
}

export default function NotificationsScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { notifications, unreadCount, markRead, markAllRead, deleteNotification, clearAll } = useNotifications();
  const [filter, setFilter] = useState<NotifType | "all">("all");
  const topPad = Platform.OS === "web" ? 67 : insets.top;

  const filtered = filter === "all" ? notifications : notifications.filter((n) => n.type === filter);
  const groupedDates = filtered.reduce<Record<string, AppNotification[]>>((acc, n) => {
    const d = new Date(n.timestamp);
    const now = new Date();
    let key: string;
    if (d.toDateString() === now.toDateString()) key = "Today";
    else if (d.toDateString() === new Date(now.getTime() - 86400000).toDateString()) key = "Yesterday";
    else key = d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
    if (!acc[key]) acc[key] = [];
    acc[key].push(n);
    return acc;
  }, {});

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: topPad, borderBottomColor: colors.border }]}>
        <Text style={[styles.title, { color: colors.foreground }]}>
          Notifications {unreadCount > 0 && <Text style={[styles.badge, { color: colors.primary }]}>({unreadCount})</Text>}
        </Text>
        <View style={{ flexDirection: "row", gap: 8 }}>
          {unreadCount > 0 && (
            <TouchableOpacity style={[styles.headerBtn, { backgroundColor: colors.secondary }]} onPress={() => { markAllRead(); Haptics.selectionAsync(); }}>
              <Text style={[styles.headerBtnText, { color: colors.primary }]}>Mark all read</Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity style={[styles.headerBtn, { backgroundColor: colors.secondary }]} onPress={() => Alert.alert("Clear all?", "This will delete all notifications.", [{ text: "Cancel", style: "cancel" }, { text: "Clear", style: "destructive", onPress: clearAll }])}>
            <Feather name="trash-2" size={14} color={colors.destructive} />
          </TouchableOpacity>
        </View>
      </View>

      <View style={[styles.filterRow, { borderBottomColor: colors.border }]}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterScroll}>
          {TYPE_FILTERS.map((f) => {
            const count = f === "all" ? notifications.filter((n) => !n.read).length : notifications.filter((n) => n.type === f && !n.read).length;
            return (
              <TouchableOpacity
                key={f}
                onPress={() => setFilter(f)}
                style={[styles.filterChip, { backgroundColor: filter === f ? colors.primary : colors.secondary, borderColor: filter === f ? colors.primary : colors.border }]}
              >
                <Text style={[styles.filterText, { color: filter === f ? colors.primaryForeground : colors.mutedForeground }]}>
                  {f === "all" ? "All" : TYPE_META[f as NotifType].label}
                </Text>
                {count > 0 && (
                  <View style={[styles.filterBadge, { backgroundColor: filter === f ? "#ffffff55" : colors.primary }]}>
                    <Text style={styles.filterBadgeText}>{count}</Text>
                  </View>
                )}
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      <ScrollView contentContainerStyle={{ padding: 16, gap: 10, paddingBottom: 100 }} showsVerticalScrollIndicator={false}>
        {filtered.length === 0 && (
          <View style={{ alignItems: "center", paddingVertical: 60, gap: 12 }}>
            <Feather name="bell-off" size={40} color={colors.mutedForeground} />
            <Text style={[styles.emptyTitle, { color: colors.mutedForeground }]}>No notifications</Text>
            <Text style={[styles.emptyBody, { color: colors.mutedForeground }]}>You're all caught up!</Text>
          </View>
        )}
        {Object.entries(groupedDates).map(([date, notifs]) => (
          <View key={date}>
            <Text style={[styles.dateGroup, { color: colors.mutedForeground }]}>{date}</Text>
            {notifs.map((n) => (
              <NotifCard
                key={n.id}
                notif={n}
                onRead={() => markRead(n.id)}
                onDelete={() => { deleteNotification(n.id); Haptics.selectionAsync(); }}
              />
            ))}
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 20, paddingBottom: 12, borderBottomWidth: StyleSheet.hairlineWidth },
  title: { fontSize: 24, fontFamily: "Inter_700Bold" },
  badge: { fontSize: 20, fontFamily: "Inter_600SemiBold" },
  headerBtn: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 10, paddingVertical: 7, borderRadius: 8 },
  headerBtnText: { fontSize: 12, fontFamily: "Inter_600SemiBold" },
  filterRow: { height: 52, borderBottomWidth: StyleSheet.hairlineWidth },
  filterScroll: { paddingHorizontal: 16, paddingVertical: 10, gap: 8, alignItems: "center", flexDirection: "row" },
  filterChip: { flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 14, paddingVertical: 7, borderRadius: 20, borderWidth: 1, height: 32, flexShrink: 0 },
  filterText: { fontSize: 12, fontFamily: "Inter_600SemiBold" },
  filterBadge: { minWidth: 18, height: 18, borderRadius: 9, alignItems: "center", justifyContent: "center", paddingHorizontal: 4 },
  filterBadgeText: { fontSize: 10, fontFamily: "Inter_700Bold", color: "#fff" },
  dateGroup: { fontSize: 11, fontFamily: "Inter_600SemiBold", letterSpacing: 0.5, marginTop: 4, marginBottom: 6 },
  card: { flexDirection: "row", alignItems: "flex-start", gap: 12, padding: 14, borderRadius: 14, borderWidth: 1, marginBottom: 8, position: "relative" },
  unreadDot: { position: "absolute", top: 14, left: 6, width: 6, height: 6, borderRadius: 3 },
  iconWrap: { width: 40, height: 40, borderRadius: 12, alignItems: "center", justifyContent: "center", flexShrink: 0 },
  cardTitle: { fontSize: 13, flex: 1, marginRight: 4 },
  timeText: { fontSize: 11, fontFamily: "Inter_400Regular", flexShrink: 0 },
  cardBody: { fontSize: 12, fontFamily: "Inter_400Regular", lineHeight: 17 },
  typeBadge: { alignSelf: "flex-start", paddingHorizontal: 7, paddingVertical: 2, borderRadius: 4, marginTop: 2 },
  typeText: { fontSize: 10, fontFamily: "Inter_600SemiBold" },
  deleteBtn: { padding: 8, marginLeft: 4, alignSelf: "flex-start" },
  emptyTitle: { fontSize: 16, fontFamily: "Inter_600SemiBold" },
  emptyBody: { fontSize: 13, fontFamily: "Inter_400Regular" },
});
