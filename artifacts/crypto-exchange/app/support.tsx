import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useRouter } from "expo-router";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  KeyboardAvoidingView,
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
import { useAuth } from "@/context/AuthContext";

const API_BASE = `https://${process.env["EXPO_PUBLIC_DOMAIN"]}`;
const WS_BASE = `wss://${process.env["EXPO_PUBLIC_DOMAIN"]}`;

type TicketStatus = "open" | "in_progress" | "resolved" | "closed";

interface TicketMessage {
  id: string;
  ticketId: string;
  sender: "user" | "support";
  senderName: string;
  body: string;
  timestamp: number;
}

interface Ticket {
  id: string;
  userId: string;
  userName: string;
  subject: string;
  status: TicketStatus;
  priority: string;
  createdAt: number;
  updatedAt: number;
  messages: TicketMessage[];
}

const STATUS_COLOR: Record<TicketStatus, string> = {
  open: "#F0B90B",
  in_progress: "#628EEA",
  resolved: "#00C087",
  closed: "#999",
};

function formatTime(ts: number): string {
  const d = new Date(ts);
  const now = new Date();
  if (d.toDateString() === now.toDateString()) {
    return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  }
  return d.toLocaleDateString([], { month: "short", day: "numeric" }) + " " + d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function ChatScreen({ ticket, userId, userName, onBack }: { ticket: Ticket; userId: string; userName: string; onBack: () => void }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [messages, setMessages] = useState<TicketMessage[]>(ticket.messages);
  const [status, setStatus] = useState<TicketStatus>(ticket.status);
  const [input, setInput] = useState("");
  const [ws, setWs] = useState<WebSocket | null>(null);
  const [connected, setConnected] = useState(false);
  const [isTyping, setIsTyping] = useState(false);
  const listRef = useRef<FlatList>(null);
  const typingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const wsUrl = `${WS_BASE}/api/ws/support?ticketId=${ticket.id}&userName=${encodeURIComponent(userName)}`;
    const socket = new WebSocket(wsUrl);

    socket.onopen = () => setConnected(true);
    socket.onclose = () => setConnected(false);
    socket.onerror = () => setConnected(false);
    socket.onmessage = (ev) => {
      try {
        const msg = JSON.parse(ev.data);
        if (msg.type === "ticket_state") {
          setMessages(msg.ticket.messages);
          setStatus(msg.ticket.status);
        } else if (msg.type === "new_message") {
          setMessages((prev) => [...prev, msg.message]);
          if (msg.message.sender === "support") Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        } else if (msg.type === "status_changed") {
          setStatus(msg.status);
        } else if (msg.type === "typing" && msg.sender === "support") {
          setIsTyping(true);
          if (typingTimer.current) clearTimeout(typingTimer.current);
          typingTimer.current = setTimeout(() => setIsTyping(false), 3000);
        }
      } catch {}
    };
    setWs(socket);
    return () => { socket.close(); if (typingTimer.current) clearTimeout(typingTimer.current); };
  }, [ticket.id, userName]);

  const sendMessage = () => {
    if (!input.trim() || !ws || ws.readyState !== WebSocket.OPEN) return;
    ws.send(JSON.stringify({ type: "send_message", body: input.trim() }));
    setInput("");
    Haptics.selectionAsync();
  };

  const sendTyping = () => {
    if (ws && ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ type: "typing" }));
  };

  const renderMsg = ({ item }: { item: TicketMessage }) => {
    const isUser = item.sender === "user" || item.senderName === userName;
    return (
      <View style={[styles.msgRow, { alignSelf: isUser ? "flex-end" : "flex-start", maxWidth: "80%" }]}>
        {!isUser && (
          <View style={[styles.avatarSmall, { backgroundColor: colors.primary + "20" }]}>
            <Feather name="headphones" size={12} color={colors.primary} />
          </View>
        )}
        <View style={{ gap: 3 }}>
          <View style={[styles.bubble, { backgroundColor: isUser ? colors.primary : colors.card, borderColor: colors.border }]}>
            <Text style={[styles.bubbleText, { color: isUser ? colors.primaryForeground : colors.foreground }]}>{item.body}</Text>
          </View>
          <Text style={[styles.msgTime, { color: colors.mutedForeground, alignSelf: isUser ? "flex-end" : "flex-start" }]}>{formatTime(item.timestamp)}</Text>
        </View>
      </View>
    );
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.background }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <View style={[styles.chatHeader, { paddingTop: insets.top + 8, backgroundColor: colors.card, borderBottomColor: colors.border }]}>
        <TouchableOpacity onPress={onBack}><Feather name="arrow-left" size={22} color={colors.foreground} /></TouchableOpacity>
        <View style={{ flex: 1, marginLeft: 12 }}>
          <Text style={[styles.chatTitle, { color: colors.foreground }]} numberOfLines={1}>{ticket.subject}</Text>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <View style={[styles.statusDot, { backgroundColor: connected ? "#00C087" : "#FF4B4B" }]} />
            <Text style={[styles.chatSub, { color: colors.mutedForeground }]}>
              {connected ? "Connected" : "Reconnecting..."}
            </Text>
            <View style={[styles.statusPill, { backgroundColor: STATUS_COLOR[status] + "20" }]}>
              <Text style={[styles.statusPillText, { color: STATUS_COLOR[status] }]}>{status.replace("_", " ")}</Text>
            </View>
          </View>
        </View>
      </View>

      <FlatList
        ref={listRef}
        data={messages}
        keyExtractor={(m) => m.id}
        renderItem={renderMsg}
        contentContainerStyle={{ padding: 16, gap: 8, paddingBottom: 20 }}
        onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: true })}
        ListFooterComponent={isTyping ? (
          <View style={styles.typingRow}>
            <View style={[styles.avatarSmall, { backgroundColor: colors.primary + "20" }]}>
              <Feather name="headphones" size={12} color={colors.primary} />
            </View>
            <View style={[styles.bubble, { backgroundColor: colors.card, borderColor: colors.border, paddingVertical: 10 }]}>
              <View style={{ flexDirection: "row", gap: 4 }}>
                {[0, 1, 2].map((i) => <View key={i} style={[styles.dot, { backgroundColor: colors.mutedForeground }]} />)}
              </View>
            </View>
          </View>
        ) : null}
      />

      {status !== "resolved" && status !== "closed" ? (
        <View style={[styles.inputBar, { backgroundColor: colors.card, borderTopColor: colors.border, paddingBottom: insets.bottom + 8 }]}>
          <TextInput
            style={[styles.chatInput, { color: colors.foreground, backgroundColor: colors.secondary }]}
            value={input}
            onChangeText={(t) => { setInput(t); sendTyping(); }}
            placeholder="Type a message..."
            placeholderTextColor={colors.mutedForeground}
            multiline
            maxLength={1000}
          />
          <TouchableOpacity onPress={sendMessage} style={[styles.sendBtn, { backgroundColor: colors.primary }]} disabled={!input.trim()}>
            <Feather name="send" size={18} color={colors.primaryForeground} />
          </TouchableOpacity>
        </View>
      ) : (
        <View style={[styles.resolvedBar, { backgroundColor: colors.card, borderTopColor: colors.border, paddingBottom: insets.bottom + 8 }]}>
          <Feather name="check-circle" size={16} color="#00C087" />
          <Text style={[styles.resolvedText, { color: colors.mutedForeground }]}>This ticket has been {status}. Open a new ticket if you need further help.</Text>
        </View>
      )}
    </KeyboardAvoidingView>
  );
}

export default function SupportScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user } = useAuth();
  const topPad = Platform.OS === "web" ? 67 : insets.top;

  const [view, setView] = useState<"list" | "new" | "chat">("list");
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState(false);
  const [activeTicket, setActiveTicket] = useState<Ticket | null>(null);
  const [subject, setSubject] = useState("");
  const [firstMessage, setFirstMessage] = useState("");
  const [creating, setCreating] = useState(false);

  const userId = user?.id ?? "guest";
  const userName = user?.displayName ?? "Guest";

  const fetchTickets = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/support/tickets?userId=${userId}`);
      const data = await res.json();
      setTickets(data.tickets ?? []);
    } catch {}
    setLoading(false);
  }, [userId]);

  useEffect(() => { fetchTickets(); }, [fetchTickets]);
  useEffect(() => { if (view === "list") fetchTickets(); }, [view, fetchTickets]);

  const createTicket = async () => {
    if (!subject.trim()) { Alert.alert("Please enter a subject"); return; }
    if (!firstMessage.trim()) { Alert.alert("Please describe your issue"); return; }
    setCreating(true);
    try {
      const res = await fetch(`${API_BASE}/api/support/tickets`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, userName, subject: subject.trim(), firstMessage: firstMessage.trim() }),
      });
      const data = await res.json();
      if (data.ticket) {
        setActiveTicket(data.ticket);
        setSubject("");
        setFirstMessage("");
        setView("chat");
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }
    } catch { Alert.alert("Failed to create ticket. Please try again."); }
    setCreating(false);
  };

  if (view === "chat" && activeTicket) {
    return <ChatScreen ticket={activeTicket} userId={userId} userName={userName} onBack={() => setView("list")} />;
  }

  if (view === "new") {
    return (
      <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.background }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <View style={[styles.header, { paddingTop: topPad, borderBottomColor: colors.border }]}>
          <TouchableOpacity onPress={() => setView("list")}><Feather name="arrow-left" size={22} color={colors.foreground} /></TouchableOpacity>
          <Text style={[styles.headerTitle, { color: colors.foreground }]}>New Support Ticket</Text>
          <View style={{ width: 22 }} />
        </View>
        <ScrollView contentContainerStyle={{ padding: 20, gap: 16 }} keyboardShouldPersistTaps="handled">
          <View style={[styles.infoCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Feather name="clock" size={16} color={colors.primary} />
            <Text style={[styles.infoText, { color: colors.mutedForeground }]}>Avg response time: under 2 minutes. Our support team is available 24/7.</Text>
          </View>
          <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>Subject</Text>
          <TextInput
            style={[styles.textInput, { color: colors.foreground, backgroundColor: colors.secondary, borderColor: colors.border }]}
            value={subject}
            onChangeText={setSubject}
            placeholder="e.g. Withdrawal not received"
            placeholderTextColor={colors.mutedForeground}
            maxLength={200}
          />
          <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>Describe your issue</Text>
          <TextInput
            style={[styles.textInput, styles.textArea, { color: colors.foreground, backgroundColor: colors.secondary, borderColor: colors.border }]}
            value={firstMessage}
            onChangeText={setFirstMessage}
            placeholder="Please describe your issue in detail..."
            placeholderTextColor={colors.mutedForeground}
            multiline
            numberOfLines={5}
            maxLength={2000}
          />
          <TouchableOpacity style={[styles.createBtn, { backgroundColor: colors.primary }]} onPress={createTicket} disabled={creating} activeOpacity={0.85}>
            {creating ? <ActivityIndicator color={colors.primaryForeground} /> : (
              <>
                <Feather name="message-circle" size={18} color={colors.primaryForeground} />
                <Text style={[styles.createBtnText, { color: colors.primaryForeground }]}>Start Live Chat</Text>
              </>
            )}
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    );
  }

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: topPad, borderBottomColor: colors.border }]}>
        <TouchableOpacity onPress={() => router.back()}><Feather name="arrow-left" size={22} color={colors.foreground} /></TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.foreground }]}>Support</Text>
        <TouchableOpacity onPress={() => setView("new")} style={[styles.newBtn, { backgroundColor: colors.primary }]}>
          <Feather name="plus" size={16} color={colors.primaryForeground} />
          <Text style={[styles.newBtnText, { color: colors.primaryForeground }]}>New</Text>
        </TouchableOpacity>
      </View>

      <View style={[styles.heroCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <View style={[styles.heroIconCircle, { backgroundColor: colors.primary + "20" }]}>
          <Feather name="headphones" size={28} color={colors.primary} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[styles.heroTitle, { color: colors.foreground }]}>24/7 Live Support</Text>
          <Text style={[styles.heroSub, { color: colors.mutedForeground }]}>Real-time chat with our support team via live WebSocket connection</Text>
        </View>
      </View>

      {loading ? (
        <View style={styles.center}><ActivityIndicator size="large" color={colors.primary} /></View>
      ) : tickets.length === 0 ? (
        <View style={styles.center}>
          <Feather name="message-square" size={44} color={colors.mutedForeground} />
          <Text style={[styles.emptyTitle, { color: colors.mutedForeground, marginTop: 12 }]}>No tickets yet</Text>
          <Text style={[styles.emptySub, { color: colors.mutedForeground }]}>Create a ticket to chat with our support team</Text>
          <TouchableOpacity style={[styles.createBtn, { backgroundColor: colors.primary, marginTop: 20, paddingHorizontal: 28 }]} onPress={() => setView("new")}>
            <Feather name="plus" size={18} color={colors.primaryForeground} />
            <Text style={[styles.createBtnText, { color: colors.primaryForeground }]}>Open New Ticket</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <ScrollView contentContainerStyle={{ padding: 16, gap: 10 }}>
          {tickets.map((t) => (
            <TouchableOpacity key={t.id} style={[styles.ticketCard, { backgroundColor: colors.card, borderColor: colors.border }]} onPress={() => { setActiveTicket(t); setView("chat"); }} activeOpacity={0.8}>
              <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 6 }}>
                <Text style={[styles.ticketSubject, { color: colors.foreground }]} numberOfLines={1}>{t.subject}</Text>
                <View style={[styles.statusPill, { backgroundColor: STATUS_COLOR[t.status] + "20" }]}>
                  <Text style={[styles.statusPillText, { color: STATUS_COLOR[t.status] }]}>{t.status.replace("_", " ")}</Text>
                </View>
              </View>
              <Text style={[styles.ticketPreview, { color: colors.mutedForeground }]} numberOfLines={1}>
                {t.messages[t.messages.length - 1]?.body ?? ""}
              </Text>
              <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: 6 }}>
                <Text style={[styles.ticketMeta, { color: colors.mutedForeground }]}>{t.messages.length} messages</Text>
                <Text style={[styles.ticketMeta, { color: colors.mutedForeground }]}>{formatTime(t.updatedAt)}</Text>
              </View>
            </TouchableOpacity>
          ))}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 20, paddingBottom: 12, borderBottomWidth: StyleSheet.hairlineWidth },
  headerTitle: { fontSize: 18, fontFamily: "Inter_700Bold" },
  newBtn: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 10 },
  newBtnText: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
  heroCard: { margin: 16, flexDirection: "row", alignItems: "center", gap: 14, padding: 16, borderRadius: 16, borderWidth: 1 },
  heroIconCircle: { width: 52, height: 52, borderRadius: 16, alignItems: "center", justifyContent: "center" },
  heroTitle: { fontSize: 16, fontFamily: "Inter_700Bold" },
  heroSub: { fontSize: 12, fontFamily: "Inter_400Regular", marginTop: 2 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 32, gap: 8 },
  emptyTitle: { fontSize: 18, fontFamily: "Inter_700Bold" },
  emptySub: { fontSize: 13, fontFamily: "Inter_400Regular", textAlign: "center" },
  ticketCard: { padding: 14, borderRadius: 14, borderWidth: 1 },
  ticketSubject: { fontSize: 14, fontFamily: "Inter_600SemiBold", flex: 1, marginRight: 8 },
  ticketPreview: { fontSize: 12, fontFamily: "Inter_400Regular" },
  ticketMeta: { fontSize: 11, fontFamily: "Inter_400Regular" },
  statusPill: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6 },
  statusPillText: { fontSize: 10, fontFamily: "Inter_600SemiBold" },
  chatHeader: { flexDirection: "row", alignItems: "center", paddingHorizontal: 16, paddingBottom: 12, borderBottomWidth: StyleSheet.hairlineWidth },
  chatTitle: { fontSize: 15, fontFamily: "Inter_700Bold" },
  chatSub: { fontSize: 11, fontFamily: "Inter_400Regular" },
  statusDot: { width: 6, height: 6, borderRadius: 3 },
  msgRow: { flexDirection: "row", alignItems: "flex-end", gap: 8 },
  avatarSmall: { width: 28, height: 28, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  bubble: { padding: 12, borderRadius: 16, borderWidth: StyleSheet.hairlineWidth, maxWidth: "100%" },
  bubbleText: { fontSize: 14, fontFamily: "Inter_400Regular", lineHeight: 20 },
  msgTime: { fontSize: 10, fontFamily: "Inter_400Regular" },
  typingRow: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 4 },
  dot: { width: 6, height: 6, borderRadius: 3 },
  inputBar: { flexDirection: "row", alignItems: "flex-end", gap: 10, padding: 12, borderTopWidth: StyleSheet.hairlineWidth },
  chatInput: { flex: 1, fontSize: 14, fontFamily: "Inter_400Regular", padding: 10, borderRadius: 12, maxHeight: 100 },
  sendBtn: { width: 42, height: 42, borderRadius: 21, alignItems: "center", justifyContent: "center" },
  resolvedBar: { flexDirection: "row", alignItems: "center", gap: 10, padding: 16, borderTopWidth: StyleSheet.hairlineWidth },
  resolvedText: { fontSize: 13, fontFamily: "Inter_400Regular", flex: 1 },
  infoCard: { flexDirection: "row", alignItems: "center", gap: 10, padding: 12, borderRadius: 12, borderWidth: 1 },
  infoText: { fontSize: 12, fontFamily: "Inter_400Regular", flex: 1 },
  fieldLabel: { fontSize: 12, fontFamily: "Inter_500Medium" },
  textInput: { fontSize: 14, fontFamily: "Inter_400Regular", padding: 14, borderRadius: 12, borderWidth: StyleSheet.hairlineWidth },
  textArea: { height: 120, textAlignVertical: "top" },
  createBtn: { flexDirection: "row", alignItems: "center", gap: 8, height: 52, borderRadius: 14, alignSelf: "stretch", justifyContent: "center" },
  createBtnText: { fontSize: 16, fontFamily: "Inter_700Bold" },
});
