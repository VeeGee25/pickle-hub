import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { Chip } from '@/components/ui';
import { ProductGrid } from '@/features/listings/components/ProductGrid';
import { useMyListings } from '@/features/listings/hooks';
import type { ListingStatus } from '@/features/listings/types';
import { useStartSelling } from '@/features/sell/useStartSelling';

const TABS: { key: string; label: string; statuses: ListingStatus[] }[] = [
  { key: 'active', label: 'Active', statuses: ['active', 'reserved'] },
  { key: 'drafts', label: 'Drafts', statuses: ['draft'] },
  { key: 'sold', label: 'Sold', statuses: ['sold'] },
  { key: 'archived', label: 'Archived', statuses: ['archived', 'removed'] },
];

export default function MyListingsScreen() {
  const [tab, setTab] = useState(TABS[0]!);
  const mine = useMyListings();
  const { startNew } = useStartSelling();
  const items = useMemo(() => (mine.data ?? []).filter((l) => tab.statuses.includes(l.status)), [mine.data, tab]);

  return (
    <View className="flex-1 bg-background">
      <View className="flex-row flex-wrap gap-2 px-4 py-3">
        {TABS.map((t) => (
          <Chip key={t.key} label={t.label} selected={t.key === tab.key} onPress={() => setTab(t)} />
        ))}
      </View>
      <ProductGrid
        data={items}
        isPending={mine.isPending}
        isError={mine.isError}
        onRetry={() => void mine.refetch()}
        onRefresh={() => void mine.refetch()}
        refreshing={mine.isRefetching}
        showStatus
        empty={{
          icon: 'pricetags-outline',
          title: `No ${tab.label.toLowerCase()} listings`,
          message: tab.key === 'active' ? 'Your live listings will appear here.' : undefined,
          actionLabel: tab.key === 'active' ? 'Sell an item' : undefined,
          onAction: tab.key === 'active' ? startNew : undefined,
        }}
      />
    </View>
  );
}
