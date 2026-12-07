import { Redirect } from 'expo-router';

// The Sell tab never renders: its tab press opens the listing form (see (tabs)/_layout.tsx).
// This redirect covers deep links to /sell.
export default function SellTab() {
  return <Redirect href="/listing-form/photos" />;
}
