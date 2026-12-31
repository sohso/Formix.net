import { PricingForm } from '@/components/admin/PricingForm';
import { getSettings } from '@/lib/settings';

export default async function Page() {
  return <PricingForm initial={await getSettings()} />;
}
