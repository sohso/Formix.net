import { SiteHeader } from '@/components/SiteHeader';
import { SiteFooter, WhatsAppFab } from '@/components/SiteFooter';

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <SiteHeader />
      <main>{children}</main>
      <SiteFooter />
      <WhatsAppFab />
    </>
  );
}
