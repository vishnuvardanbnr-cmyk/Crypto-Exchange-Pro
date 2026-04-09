import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Dimensions,
  GestureResponderEvent,
  PanResponder,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import Svg, {
  Circle,
  Defs,
  Line,
  LinearGradient,
  Path,
  Rect,
  Stop,
} from "react-native-svg";
import { useTheme } from "@/context/ThemeContext";

interface Candle {
  t: number;
  o: number;
  h: number;
  l: number;
  c: number;
  v: number;
}

interface PriceChartProps {
  symbol: string;
  interval: string;
  height?: number;
  onChartTypeChange?: (type: "line" | "candle") => void;
}

function getApiBase() {
  const domain = process.env["EXPO_PUBLIC_DOMAIN"] ?? "";
  return domain ? `https://${domain}` : "http://localhost:8080";
}

function formatDate(ts: number, interval: string): string {
  const d = new Date(ts);
  if (interval === "1D" || interval === "1W") {
    return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
  }
  return d.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
}

function fmt(n: number): string {
  if (n >= 1000) return n.toLocaleString(undefined, { maximumFractionDigits: 2 });
  if (n >= 1) return n.toFixed(4);
  return n.toFixed(6);
}

const PADDING = { top: 12, bottom: 28, left: 0, right: 68 };

export default function PriceChart({ symbol, interval, height = 220 }: PriceChartProps) {
  const { colors, scheme } = useTheme();
  const screenWidth = Dimensions.get("window").width;
  const width = screenWidth;
  const chartW = width - PADDING.left - PADDING.right;
  const chartH = height - PADDING.top - PADDING.bottom;

  const [candles, setCandles] = useState<Candle[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [chartType, setChartType] = useState<"line" | "candle">("line");
  const [crosshair, setCrosshair] = useState<{ x: number; candleIdx: number } | null>(null);

  const greenColor = "#0ECB81";
  const redColor = "#F6465D";

  const fetchCandles = useCallback(async () => {
    setLoading(true);
    setError(false);
    try {
      const res = await fetch(`${getApiBase()}/api/klines/${symbol}?interval=${interval}`);
      if (!res.ok) throw new Error("bad response");
      const data = await res.json();
      setCandles(data.candles ?? []);
    } catch {
      setError(true);
    }
    setLoading(false);
  }, [symbol, interval]);

  useEffect(() => {
    fetchCandles();
  }, [fetchCandles]);

  const { minPrice, maxPrice, priceRange, candleWidth, candleGap, scaleY, scaleX, pathD, fillD } = useMemo(() => {
    if (candles.length === 0) return {} as any;

    const allLows = candles.map((c) => c.l);
    const allHighs = candles.map((c) => c.h);
    const minP = Math.min(...allLows);
    const maxP = Math.max(...allHighs);
    const padding = (maxP - minP) * 0.08;
    const mn = minP - padding;
    const mx = maxP + padding;
    const range = mx - mn;

    const n = candles.length;
    const cw = Math.max(2, (chartW / n) * 0.6);
    const gap = chartW / n;

    const sy = (price: number) => PADDING.top + ((mx - price) / range) * chartH;
    const sx = (i: number) => PADDING.left + i * gap + gap / 2;

    const closePrices = candles.map((c, i) => ({ x: sx(i), y: sy(c.c) }));
    const pd = closePrices.reduce((acc, pt, i) => {
      if (i === 0) return `M${pt.x},${pt.y}`;
      const prev = closePrices[i - 1];
      const cpx = (prev.x + pt.x) / 2;
      return `${acc} C${cpx},${prev.y} ${cpx},${pt.y} ${pt.x},${pt.y}`;
    }, "");

    const lastX = closePrices[closePrices.length - 1]?.x ?? chartW;
    const fd = `${pd} L${lastX},${height} L${closePrices[0].x},${height} Z`;

    return { minPrice: mn, maxPrice: mx, priceRange: range, candleWidth: cw, candleGap: gap, scaleY: sy, scaleX: sx, pathD: pd, fillD: fd };
  }, [candles, chartW, chartH, height]);

  const panResponder = useMemo(() =>
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: (e) => handleTouch(e),
      onPanResponderMove: (e) => handleTouch(e),
      onPanResponderRelease: () => setCrosshair(null),
      onPanResponderTerminate: () => setCrosshair(null),
    }),
    [candles, scaleX]
  );

  function handleTouch(e: GestureResponderEvent) {
    if (!candles.length || !scaleX) return;
    const x = e.nativeEvent.locationX - PADDING.left;
    const idx = Math.max(0, Math.min(candles.length - 1, Math.round(x / candleGap)));
    setCrosshair({ x: scaleX(idx), candleIdx: idx });
  }

  const activeCandle = crosshair != null ? candles[crosshair.candleIdx] : candles[candles.length - 1];
  const isPositive = !candles.length ? true : candles[candles.length - 1].c >= candles[0].o;
  const lineColor = isPositive ? greenColor : redColor;

  const priceLabels = useMemo(() => {
    if (!priceRange) return [];
    const count = 4;
    return Array.from({ length: count + 1 }, (_, i) => {
      const price = maxPrice - (priceRange / count) * i;
      return { price, y: PADDING.top + ((maxPrice - price) / priceRange) * chartH };
    });
  }, [maxPrice, priceRange, chartH]);

  if (loading) {
    return (
      <View style={[styles.loadingBox, { height, backgroundColor: colors.background }]}>
        <ActivityIndicator color={colors.primary} size="small" />
        <Text style={[styles.loadingText, { color: colors.mutedForeground }]}>Loading chart...</Text>
      </View>
    );
  }

  if (error || candles.length === 0) {
    return (
      <View style={[styles.loadingBox, { height, backgroundColor: colors.background }]}>
        <Text style={[styles.loadingText, { color: colors.mutedForeground }]}>Chart unavailable</Text>
        <TouchableOpacity onPress={fetchCandles} style={[styles.retryBtn, { backgroundColor: colors.secondary }]}>
          <Text style={[styles.retryText, { color: colors.primary }]}>Retry</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={{ backgroundColor: colors.background }}>
      <View style={styles.chartControls}>
        <View style={styles.priceInfo}>
          {activeCandle && (
            <>
              <Text style={[styles.crosshairPrice, { color: activeCandle.c >= activeCandle.o ? greenColor : redColor }]}>
                ${fmt(activeCandle.c)}
              </Text>
              <Text style={[styles.crosshairDate, { color: colors.mutedForeground }]}>
                {crosshair ? formatDate(activeCandle.t, interval) : "Current"}
              </Text>
            </>
          )}
        </View>
        <View style={styles.typeToggle}>
          <TouchableOpacity
            onPress={() => setChartType("line")}
            style={[styles.typeBtn, { backgroundColor: chartType === "line" ? colors.primary : colors.secondary }]}
          >
            <Text style={[styles.typeBtnText, { color: chartType === "line" ? colors.primaryForeground : colors.mutedForeground }]}>Line</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => setChartType("candle")}
            style={[styles.typeBtn, { backgroundColor: chartType === "candle" ? colors.primary : colors.secondary }]}
          >
            <Text style={[styles.typeBtnText, { color: chartType === "candle" ? colors.primaryForeground : colors.mutedForeground }]}>Candles</Text>
          </TouchableOpacity>
        </View>
      </View>

      {activeCandle && chartType === "candle" && (
        <View style={styles.ohlcRow}>
          {[
            { label: "O", value: fmt(activeCandle.o) },
            { label: "H", value: fmt(activeCandle.h), color: greenColor },
            { label: "L", value: fmt(activeCandle.l), color: redColor },
            { label: "C", value: fmt(activeCandle.c) },
          ].map(({ label, value, color }) => (
            <Text key={label} style={[styles.ohlcText, { color: colors.mutedForeground }]}>
              <Text style={styles.ohlcLabel}>{label} </Text>
              <Text style={{ color: color ?? colors.foreground }}>{value}</Text>
            </Text>
          ))}
        </View>
      )}

      <View {...panResponder.panHandlers} style={{ height }}>
        <Svg width={width} height={height}>
          <Defs>
            <LinearGradient id="chartGrad" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0%" stopColor={lineColor} stopOpacity="0.3" />
              <Stop offset="100%" stopColor={lineColor} stopOpacity="0" />
            </LinearGradient>
          </Defs>

          {priceLabels.map(({ price, y }, i) => (
            <React.Fragment key={i}>
              <Line
                x1={PADDING.left}
                y1={y}
                x2={width - PADDING.right}
                y2={y}
                stroke={colors.border}
                strokeWidth={StyleSheet.hairlineWidth}
                strokeDasharray="4,6"
              />
              <Text
                style={[styles.priceLabel, { position: "absolute", right: 4, top: y - 8, color: colors.mutedForeground }]}
              >
                {fmt(price)}
              </Text>
            </React.Fragment>
          ))}

          {chartType === "line" ? (
            <>
              <Path d={fillD} fill="url(#chartGrad)" />
              <Path d={pathD} stroke={lineColor} strokeWidth={2.5} fill="none" strokeLinecap="round" strokeLinejoin="round" />
              {crosshair == null && candles.length > 0 && (
                <Circle
                  cx={scaleX(candles.length - 1)}
                  cy={scaleY(candles[candles.length - 1].c)}
                  r={4}
                  fill={lineColor}
                  stroke={colors.background}
                  strokeWidth={2}
                />
              )}
            </>
          ) : (
            candles.map((c, i) => {
              const x = scaleX(i);
              const isGreen = c.c >= c.o;
              const color = isGreen ? greenColor : redColor;
              const bodyTop = scaleY(Math.max(c.o, c.c));
              const bodyBot = scaleY(Math.min(c.o, c.c));
              const bodyH = Math.max(1, bodyBot - bodyTop);
              return (
                <React.Fragment key={i}>
                  <Line x1={x} y1={scaleY(c.h)} x2={x} y2={scaleY(c.l)} stroke={color} strokeWidth={1} />
                  <Rect
                    x={x - candleWidth / 2}
                    y={bodyTop}
                    width={candleWidth}
                    height={bodyH}
                    fill={color}
                    opacity={0.9}
                  />
                </React.Fragment>
              );
            })
          )}

          {crosshair && (
            <>
              <Line
                x1={crosshair.x}
                y1={PADDING.top}
                x2={crosshair.x}
                y2={height - PADDING.bottom}
                stroke={colors.mutedForeground}
                strokeWidth={StyleSheet.hairlineWidth}
                strokeDasharray="4,3"
              />
              {activeCandle && (
                <>
                  <Line
                    x1={PADDING.left}
                    y1={scaleY(activeCandle.c)}
                    x2={width - PADDING.right}
                    y2={scaleY(activeCandle.c)}
                    stroke={colors.mutedForeground}
                    strokeWidth={StyleSheet.hairlineWidth}
                    strokeDasharray="4,3"
                  />
                  <Circle
                    cx={crosshair.x}
                    cy={scaleY(activeCandle.c)}
                    r={5}
                    fill={activeCandle.c >= activeCandle.o ? greenColor : redColor}
                    stroke={colors.background}
                    strokeWidth={2}
                  />
                </>
              )}
            </>
          )}
        </Svg>

        {priceLabels.map(({ price, y }, i) => (
          <Text
            key={i}
            style={[styles.priceLabel, { position: "absolute", right: 4, top: y - 8, color: colors.mutedForeground }]}
          >
            {fmt(price)}
          </Text>
        ))}

        {activeCandle && (
          <View
            style={[
              styles.crosshairPriceBubble,
              {
                top: scaleY(activeCandle.c) - 10,
                right: 4,
                backgroundColor: activeCandle.c >= activeCandle.o ? greenColor : redColor,
              },
            ]}
          >
            <Text style={styles.crosshairBubbleText}>{fmt(activeCandle.c)}</Text>
          </View>
        )}
      </View>

      <View style={[styles.timeAxis, { borderTopColor: colors.border }]}>
        {[0, Math.floor(candles.length * 0.25), Math.floor(candles.length * 0.5), Math.floor(candles.length * 0.75), candles.length - 1].map((idx) => {
          const c = candles[idx];
          if (!c) return null;
          return (
            <Text key={idx} style={[styles.timeLabel, { color: colors.mutedForeground }]}>
              {formatDate(c.t, interval)}
            </Text>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  loadingBox: { alignItems: "center", justifyContent: "center", gap: 8 },
  loadingText: { fontSize: 12, fontFamily: "Inter_400Regular" },
  retryBtn: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 8, marginTop: 4 },
  retryText: { fontSize: 12, fontFamily: "Inter_600SemiBold" },
  chartControls: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 16, paddingBottom: 6 },
  priceInfo: { gap: 2 },
  crosshairPrice: { fontSize: 18, fontFamily: "Inter_700Bold" },
  crosshairDate: { fontSize: 11, fontFamily: "Inter_400Regular" },
  typeToggle: { flexDirection: "row", gap: 4 },
  typeBtn: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 7 },
  typeBtnText: { fontSize: 11, fontFamily: "Inter_600SemiBold" },
  ohlcRow: { flexDirection: "row", gap: 14, paddingHorizontal: 16, paddingBottom: 6 },
  ohlcText: { fontSize: 11, fontFamily: "Inter_400Regular" },
  ohlcLabel: { fontFamily: "Inter_600SemiBold" },
  priceLabel: { fontSize: 9, fontFamily: "Inter_500Medium" },
  crosshairPriceBubble: { position: "absolute", paddingHorizontal: 5, paddingVertical: 2, borderRadius: 4 },
  crosshairBubbleText: { fontSize: 9, fontFamily: "Inter_700Bold", color: "#fff" },
  timeAxis: { flexDirection: "row", justifyContent: "space-between", paddingHorizontal: 8, paddingTop: 4, borderTopWidth: StyleSheet.hairlineWidth },
  timeLabel: { fontSize: 9, fontFamily: "Inter_400Regular" },
});
