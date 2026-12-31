import type { Metadata } from 'next';
import { OrderWizard } from '@/components/order/OrderWizard';
import { getCatalog } from '@/lib/catalog';
import { getSettings } from '@/lib/settings';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Upload a model | رفع تصميم' };

export default async function OrderPage({ searchParams }: { searchParams: Promise<{ material?: string }> }) {
  const [materials, settings, sp] = await Promise.all([getCatalog(), getSettings().catch(() => null), searchParams]);
  return <OrderWizard materials={materials.filter((m) => m.colors.length > 0)} deliveryFee={settings?.delivery_fee ?? 0} initialMaterial={sp.material} />;
}
