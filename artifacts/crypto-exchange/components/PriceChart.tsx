import React, { useMemo } from "react";
import { Dimensions, View } from "react-native";
import Svg, { Defs, LinearGradient, Path, Stop } from "react-native-svg";
import { useTheme } from "@/context/ThemeContext";

interface PriceChartProps {
  basePrice: number;
  positive: boolean;
  height?: number;
  width?: number;
  showGradient?: boolean;
}

function generateChartData(basePrice: number, count = 60): number[] {
  const data: number[] = [basePrice];
  for (let i = 1; i < count; i++) {
    const last = data[i - 1];
    const change = (Math.random() - 0.48) * last * 0.008;
    data.push(Math.max(last + change, last * 0.95));
  }
  return data;
}

export default function PriceChart({ basePrice, positive, height = 80, showGradient = true }: PriceChartProps) {
  const { colors } = useTheme();
  const screenWidth = Dimensions.get("window").width;
  const width = screenWidth;
  const data = useMemo(() => generateChartData(basePrice), [basePrice]);

  const minVal = Math.min(...data);
  const maxVal = Math.max(...data);
  const range = maxVal - minVal || 1;

  const points = data.map((v, i) => ({
    x: (i / (data.length - 1)) * width,
    y: height - ((v - minVal) / range) * (height - 8) - 4,
  }));

  const pathD = points.reduce((acc, pt, i) => {
    if (i === 0) return `M${pt.x},${pt.y}`;
    const prev = points[i - 1];
    const cpx = (prev.x + pt.x) / 2;
    return `${acc} C${cpx},${prev.y} ${cpx},${pt.y} ${pt.x},${pt.y}`;
  }, "");

  const fillD = `${pathD} L${width},${height} L0,${height} Z`;
  const lineColor = positive ? colors.success : colors.destructive;

  return (
    <View style={{ height, width }}>
      <Svg width={width} height={height}>
        {showGradient && (
          <Defs>
            <LinearGradient id="grad" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0%" stopColor={lineColor} stopOpacity="0.25" />
              <Stop offset="100%" stopColor={lineColor} stopOpacity="0" />
            </LinearGradient>
          </Defs>
        )}
        {showGradient && <Path d={fillD} fill="url(#grad)" />}
        <Path d={pathD} stroke={lineColor} strokeWidth={2} fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    </View>
  );
}
