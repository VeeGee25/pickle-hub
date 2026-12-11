import { isValidElement, useCallback, useEffect, useRef, type ComponentRef, type ReactElement, type Ref } from 'react';
import {
  ActivityIndicator,
  Platform,
  ScrollView,
  StyleSheet,
  type LayoutChangeEvent,
  type RefreshControlProps,
  type ScrollViewProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { GestureDetector, ScrollView as GHScrollView, usePanGesture } from 'react-native-gesture-handler';
import Animated, {
  cancelAnimation,
  interpolate,
  scrollTo,
  useAnimatedRef,
  useAnimatedStyle,
  useScrollOffset,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { cssInterop } from 'nativewind';
import { useTheme } from '@/theme/ThemeProvider';

type ScrollViewHandle = ComponentRef<typeof ScrollView>;

export type BouncyScrollViewProps = Omit<ScrollViewProps, 'ref'> & {
  ref?: Ref<ScrollViewHandle>;
  /** Mirrors the pull direction for `inverted` lists (chat). */
  inverted?: boolean;
};

/** How far (pt) the content must be pulled down before letting go starts a refresh. */
const REFRESH_THRESHOLD = 72;
/** Where the content rests while a refresh is running, leaving room for the spinner. */
const REFRESH_HOLD = 56;
/** iOS-style resistance: lower means stiffer. */
const RESISTANCE = 0.55;
const EDGE_EPSILON = 1;
const SPRING = { damping: 26, stiffness: 260, mass: 0.9 } as const;

/** Style keys that size and place the scroller; they go on the outer wrapper, the rest stay on the scroller. */
const OUTER_KEYS = new Set<string>([
  'flex',
  'flexGrow',
  'flexShrink',
  'flexBasis',
  'alignSelf',
  'width',
  'height',
  'minWidth',
  'minHeight',
  'maxWidth',
  'maxHeight',
  'margin',
  'marginTop',
  'marginBottom',
  'marginLeft',
  'marginRight',
  'marginHorizontal',
  'marginVertical',
  'marginStart',
  'marginEnd',
  'position',
  'top',
  'bottom',
  'left',
  'right',
  'start',
  'end',
  'zIndex',
]);

function splitStyle(style: StyleProp<ViewStyle>): [ViewStyle, ViewStyle] {
  const flat = (StyleSheet.flatten(style) ?? {}) as Record<string, unknown>;
  const outer: Record<string, unknown> = {};
  const inner: Record<string, unknown> = {};
  for (const key of Object.keys(flat)) (OUTER_KEYS.has(key) ? outer : inner)[key] = flat[key];
  return [outer as ViewStyle, inner as ViewStyle];
}

/** Distance the content moves for a given finger distance past the edge. */
function rubberBand(distance: number, dimension: number) {
  'worklet';
  const d = Math.max(dimension, 1);
  const moved = (1 - 1 / ((Math.abs(distance) * RESISTANCE) / d + 1)) * d;
  return distance < 0 ? -moved : moved;
}

/** Inverse of {@link rubberBand}: the finger distance that produced a given content offset. */
function rubberBandInverse(moved: number, dimension: number) {
  'worklet';
  const d = Math.max(dimension, 1);
  const m = Math.min(Math.abs(moved), d * 0.99);
  const distance = (d / RESISTANCE) * (1 / (1 - m / d) - 1);
  return moved < 0 ? -distance : distance;
}

/**
 * Android: a ScrollView whose content follows the finger with resistance past either edge and
 * springs back on release (iOS-style rubber band). Pull-to-refresh is driven by the same pull: pass
 * a normal `<RefreshControl refreshing onRefresh />` and its props are used here instead of the
 * native Android swipe-refresh, which would otherwise swallow the pull at the top.
 */
function AndroidBouncyScrollView({
  ref,
  inverted = false,
  horizontal = false,
  refreshControl,
  style,
  onLayout,
  onContentSizeChange,
  children,
  ...rest
}: BouncyScrollViewProps) {
  const { colors } = useTheme();
  const animatedRef = useAnimatedRef<ScrollViewHandle>();
  const offset = useScrollOffset(animatedRef);

  const refresh = isValidElement(refreshControl)
    ? (refreshControl as ReactElement<RefreshControlProps>).props
    : undefined;
  const canRefresh = !!refresh?.onRefresh && refresh.enabled !== false && !horizontal && !inverted;
  const refreshing = !!refresh?.refreshing;

  const viewport = useSharedValue(1);
  const content = useSharedValue(0);
  const translate = useSharedValue(0); // signed, in screen direction
  const pull = useSharedValue(0); // finger distance past the edge, in list direction (+ = start edge)
  const lastTranslation = useSharedValue(0);
  const dragging = useSharedValue(false);
  const refreshingSV = useSharedValue(refreshing);
  const holding = useSharedValue(false);
  const dir = inverted ? -1 : 1;

  const setRef = useCallback(
    (node: ScrollViewHandle | null) => {
      animatedRef(node);
      if (typeof ref === 'function') ref(node);
      else if (ref) (ref as { current: ScrollViewHandle | null }).current = node;
    },
    [animatedRef, ref],
  );

  const handleLayout = useCallback(
    (e: LayoutChangeEvent) => {
      viewport.set(horizontal ? e.nativeEvent.layout.width : e.nativeEvent.layout.height);
      onLayout?.(e);
    },
    [horizontal, onLayout, viewport],
  );

  const handleContentSizeChange = useCallback(
    (w: number, h: number) => {
      content.set(horizontal ? w : h);
      onContentSizeChange?.(w, h);
    },
    [content, horizontal, onContentSizeChange],
  );

  // --- refresh lifecycle (JS side) ---
  const onRefresh = refresh?.onRefresh;
  const onRefreshRef = useRef(onRefresh);
  const refreshingRef = useRef(refreshing);
  useEffect(() => {
    onRefreshRef.current = onRefresh;
    refreshingRef.current = refreshing;
  }, [onRefresh, refreshing]);
  const pendingRef = useRef(false);
  const pendingTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const releaseHold = useCallback(() => {
    holding.set(false);
    if (!dragging.get() && translate.get() > 0) translate.set(withSpring(0, SPRING));
  }, [dragging, holding, translate]);

  const triggerRefresh = useCallback(() => {
    pendingRef.current = true;
    clearTimeout(pendingTimer.current);
    // If the screen never reports `refreshing` (very fast or fire-and-forget refresh), let go anyway.
    pendingTimer.current = setTimeout(() => {
      pendingRef.current = false;
      if (!refreshingRef.current) releaseHold();
    }, 800);
    onRefreshRef.current?.();
  }, [releaseHold]);

  useEffect(() => {
    refreshingSV.set(refreshing);
    if (refreshing) {
      pendingRef.current = false;
      clearTimeout(pendingTimer.current);
    } else if (!pendingRef.current) {
      releaseHold();
    }
  }, [refreshing, refreshingSV, releaseHold]);

  useEffect(() => () => clearTimeout(pendingTimer.current), []);

  // --- gesture (UI thread) ---
  const pan = usePanGesture({
    // Activate along the scroll axis; give up on a clear cross-axis drag so nested scrollers win.
    activeOffsetX: horizontal ? [-6, 6] : undefined,
    activeOffsetY: horizontal ? undefined : [-6, 6],
    failOffsetX: horizontal ? undefined : [-14, 14],
    failOffsetY: horizontal ? [-14, 14] : undefined,
    onActivate: (e) => {
      'worklet';
      cancelAnimation(translate);
      dragging.set(true);
      lastTranslation.set(horizontal ? e.translationX : e.translationY);
      pull.set(rubberBandInverse(translate.get() * dir, viewport.get()));
    },
    onUpdate: (e) => {
      'worklet';
      const t = horizontal ? e.translationX : e.translationY;
      const delta = (t - lastTranslation.get()) * dir;
      lastTranslation.set(t);

      const max = Math.max(0, content.get() - viewport.get());
      const o = offset.get();
      let p = pull.get();
      if (p === 0) {
        if (delta > 0 && o <= EDGE_EPSILON) p = delta;
        else if (delta < 0 && o >= max - EDGE_EPSILON) p = delta;
      } else {
        p = p > 0 ? Math.max(0, p + delta) : Math.min(0, p + delta);
      }
      pull.set(p);

      if (p !== 0) {
        // Hold the scroller at its edge so the native scroll doesn't also move while we stretch.
        const edge = p > 0 ? 0 : max;
        scrollTo(animatedRef, horizontal ? edge : 0, horizontal ? 0 : edge, false);
      }
      translate.set(rubberBand(p, viewport.get()) * dir);
    },
    onFinalize: () => {
      'worklet';
      if (!dragging.get()) return;
      dragging.set(false);
      pull.set(0);
      const pulled = translate.get() * dir; // > 0 means past the start edge
      if (canRefresh && pulled >= REFRESH_THRESHOLD && !refreshingSV.get() && !holding.get()) {
        holding.set(true);
        translate.set(withSpring(REFRESH_HOLD, SPRING));
        scheduleOnRN(triggerRefresh);
      } else if (canRefresh && pulled > 0 && (refreshingSV.get() || holding.get())) {
        translate.set(withSpring(REFRESH_HOLD, SPRING));
      } else {
        translate.set(withSpring(0, SPRING));
      }
    },
  });

  const contentStyle = useAnimatedStyle(() => ({
    transform: horizontal ? [{ translateX: translate.get() }] : [{ translateY: translate.get() }],
  }));

  const indicatorStyle = useAnimatedStyle(() => {
    const progress = interpolate(translate.get(), [0, REFRESH_THRESHOLD], [0, 1], 'clamp');
    return {
      opacity: progress,
      transform: [{ scale: 0.6 + progress * 0.4 }, { rotate: `${progress * 270}deg` }],
    };
  });

  const [outerStyle, innerStyle] = splitStyle(style as StyleProp<ViewStyle>);

  return (
    <GestureDetector gesture={pan}>
      <Animated.View style={[styles.outer, outerStyle]}>
        {canRefresh && (
          <Animated.View pointerEvents="none" style={[styles.indicator, indicatorStyle]}>
            <ActivityIndicator color={colors.primary} />
          </Animated.View>
        )}
        <Animated.View style={[styles.inner, contentStyle]}>
          <GHScrollView
            {...rest}
            ref={setRef}
            horizontal={horizontal}
            style={[styles.inner, innerStyle]}
            overScrollMode="never"
            simultaneousWith={pan}
            onLayout={handleLayout}
            onContentSizeChange={handleContentSizeChange}
          >
            {children}
          </GHScrollView>
        </Animated.View>
      </Animated.View>
    </GestureDetector>
  );
}

/** iOS already rubber-bands natively and its RefreshControl rides on the bounce, so keep it native. */
function IOSBouncyScrollView({ inverted: _inverted, ...props }: BouncyScrollViewProps) {
  return <ScrollView bounces {...props} />;
}

/**
 * Drop-in ScrollView with a rubber-band overscroll on every platform. Lists use it through
 * `renderScrollComponent={renderBouncyScroll}` (FlatList) or `renderScrollComponent={BouncyScrollView}`
 * (FlashList); keep passing `refreshControl={<RefreshControl ... />}` as usual.
 */
export const BouncyScrollView = Platform.OS === 'android' ? AndroidBouncyScrollView : IOSBouncyScrollView;

cssInterop(BouncyScrollView, {
  className: 'style',
  contentContainerClassName: 'contentContainerStyle',
});

/** `renderScrollComponent` for FlatList/SectionList. */
export function renderBouncyScroll(props: ScrollViewProps) {
  return <BouncyScrollView {...props} />;
}

const styles = StyleSheet.create({
  // Same defaults as RN's ScrollView so the wrapper fills (or shrinks into) its parent like one.
  outer: { overflow: 'hidden', flexGrow: 1, flexShrink: 1 },
  inner: { flexGrow: 1, flexShrink: 1 },
  indicator: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: REFRESH_HOLD,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
