# Accessibility

Target: WCAG 2.2 AA for the mobile app, checked in Phase 6c. These are the conventions to keep when adding screens.

## Colour and contrast

- All colours come from [`src/theme/tokens.ts`](../apps/mobile/src/theme/tokens.ts), in light and dark sets.
- Every text colour passes 4.5:1 on every background (`background`, `surface`, `surface-muted`) in both themes, including badge text on its 15% tint. The light `warning` colour was darkened in Phase 6c (`#A15C07` → `#8A4F06`) because warning badges were at 4.0:1.
- `border` is for decoration only (cards, dividers). Anything whose outline is what shows it's a control (text fields, dropdowns, code boxes, the off state of switches, the Home search bar) uses `border-strong`, which is at least 3:1 against every background (WCAG 1.4.11).
- Text on `bg-accent` must use `text-accent-foreground`; default text on lime is 1.2:1 in dark mode.

## Screen readers

- Every tappable element has `accessibilityRole`, and icon-only ones have `accessibilityLabel`. `Button`, `Chip`, `SelectField`, `Input` and `StarRating` set roles, labels and states (`selected`, `disabled`, `busy`, `checked`) for you.
- `Text` with `variant="title" | "section" | "heading"` is announced as a heading, so users can jump between sections. `display` (used for prices) and body text are not.
- Don't wrap content in a tappable backdrop: a pressable parent makes VoiceOver read the whole block as one button. Put the backdrop behind as a sibling (see `MenuSheet`) and give the sheet `accessibilityViewIsModal`.
- Form errors are read out when they appear (`accessibilityLiveRegion` on the error text in `Input`).
- Decorative icons inside a labelled control are hidden from screen readers.

## Touch targets

- At least 44×44pt. Controls drawn smaller (chips, small buttons, the Appearance switcher, text links, header icons) extend their touch area with `hitSlop`.

## Text size

- `Text` and `Input` follow the system font size up to 160% (`maxFontSizeMultiplier={1.6}`), so layouts stay usable at the largest settings. Fixed-height controls (36pt chips, 44–56pt buttons, 48pt fields) fit 160% text.
- Not yet checked on a device at the largest font setting; that's done with Maestro screenshots in Phase 6d.

## Motion

- The loading skeleton stops animating when the system "reduce motion" setting is on.

## How to check

- Contrast and tap-target scans were scripted during Phase 6c (WCAG formulas over the tokens; a scan of every `Pressable` for role, label and size). Re-run them when changing tokens or adding controls.
- `src/components/ui/__tests__/Accessibility.test.tsx` covers headings, the menu sheet and the code entry.
- On a device: TalkBack (Android) or VoiceOver (iOS) through each main flow, and the largest font size in system settings.

## Large text check (Phase 6d)

At Android's largest font size (2.0) the main screens were captured with Maestro (`pnpm e2e --large-text`). Bottom tab labels now scale up to 1.3× (they were cut off before). Known cosmetic issues at this size: category tiles truncate their names, and the "Browse categories" heading touches its "View all" link.
