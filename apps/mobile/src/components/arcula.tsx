import { useEffect, useRef } from "react";
import { Animated, Easing, View } from "react-native";
import Svg, { Circle, Defs, Ellipse, G, Path, RadialGradient, Stop } from "react-native-svg";

export type ArculaState = "idle" | "thinking" | "happy";

/**
 * Arcula — the gold-coin assistant mascot. A hand-drawn svg face with idle /
 * thinking / happy expressions. While "thinking" she gently bobs (RN Animated,
 * not reanimated, so it runs under react-native-web in tests).
 */
export function Arcula({ state = "idle", size = 56 }: { state?: ArculaState; size?: number }) {
  const bob = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (state !== "thinking") {
      bob.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(bob, {
          toValue: 1,
          duration: 600,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(bob, {
          toValue: 0,
          duration: 600,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [state, bob]);

  const translateY = bob.interpolate({ inputRange: [0, 1], outputRange: [0, -4] });
  const eyeColor = "#0a0f0d";

  return (
    <Animated.View
      style={{ width: size, height: size, transform: [{ translateY }] }}
      accessibilityRole="image"
      accessibilityLabel="Arcula, your assistant"
    >
      <Svg width={size} height={size} viewBox="0 0 100 100">
        <Defs>
          <RadialGradient id="coin" cx="40%" cy="35%" r="75%">
            <Stop offset="0%" stopColor="#fde68a" />
            <Stop offset="60%" stopColor="#f59e0b" />
            <Stop offset="100%" stopColor="#b45309" />
          </RadialGradient>
        </Defs>
        <Circle cx={50} cy={50} r={48} fill="url(#coin)" stroke="#92400e" strokeWidth={2} />
        <Circle cx={50} cy={50} r={40} fill="none" stroke="#fbbf24" strokeWidth={2} opacity={0.7} />
        {/* cheeks */}
        <Ellipse cx={32} cy={58} rx={6} ry={4} fill="#f87171" opacity={0.5} />
        <Ellipse cx={68} cy={58} rx={6} ry={4} fill="#f87171" opacity={0.5} />
        {/* eyes */}
        {state === "happy" ? (
          <G>
            <Path
              d="M28 46 q6 -8 12 0"
              stroke={eyeColor}
              strokeWidth={3}
              fill="none"
              strokeLinecap="round"
            />
            <Path
              d="M60 46 q6 -8 12 0"
              stroke={eyeColor}
              strokeWidth={3}
              fill="none"
              strokeLinecap="round"
            />
          </G>
        ) : (
          <G>
            <Circle cx={36} cy={46} r={4.5} fill={eyeColor} />
            <Circle cx={64} cy={46} r={4.5} fill={eyeColor} />
            <Circle cx={37.5} cy={44.5} r={1.5} fill="#ffffff" />
            <Circle cx={65.5} cy={44.5} r={1.5} fill="#ffffff" />
          </G>
        )}
        {/* mouth */}
        {state === "happy" ? (
          <Path d="M38 60 q12 14 24 0 q-12 6 -24 0" fill={eyeColor} />
        ) : state === "thinking" ? (
          <Circle cx={50} cy={62} r={3} fill={eyeColor} />
        ) : (
          <Path
            d="M40 60 q10 8 20 0"
            stroke={eyeColor}
            strokeWidth={3}
            fill="none"
            strokeLinecap="round"
          />
        )}
        {/* thinking dots */}
        {state === "thinking" ? (
          <G>
            <Circle cx={78} cy={26} r={3} fill="#ffffff" opacity={0.9} />
            <Circle cx={86} cy={20} r={2} fill="#ffffff" opacity={0.7} />
          </G>
        ) : null}
      </Svg>
    </Animated.View>
  );
}

/** Static fallback wrapper kept for layout symmetry; renders the avatar in a box. */
export function ArculaBadge({ state, size }: { state?: ArculaState; size?: number }) {
  return (
    <View>
      <Arcula state={state} size={size} />
    </View>
  );
}
