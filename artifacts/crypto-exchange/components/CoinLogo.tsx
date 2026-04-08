import React from "react";
import { StyleSheet, Text, View } from "react-native";

interface CoinLogoProps {
  logo: string;
  color: string;
  size?: number;
}

export default function CoinLogo({ logo, color, size = 40 }: CoinLogoProps) {
  const fontSize = size * 0.4;
  const borderRadius = size / 2;
  const bgColor = color + "22";

  return (
    <View style={[styles.circle, { width: size, height: size, borderRadius, backgroundColor: bgColor }]}>
      <Text style={[styles.text, { fontSize, color }]}>{logo}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  circle: { alignItems: "center", justifyContent: "center" },
  text: { fontFamily: "Inter_700Bold" },
});
