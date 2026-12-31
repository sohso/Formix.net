import { Hero } from '@/components/home/Hero';
import { ContactSection, Faq, HowItWorks, MaterialsSection } from '@/components/home/Sections';
import { getCatalog } from '@/lib/catalog';

export const dynamic = 'force-dynamic';

export default async function Home() {
  const materials = await getCatalog();
  const ld = {
    '@context': 'https://schema.org',
    '@type': 'LocalBusiness',
    name: 'Formix',
    description: '3D printing service in Egypt',
    areaServed: 'EG',
    url: process.env.NEXT_PUBLIC_SITE_URL,
    priceRange: 'EGP',
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />
      <Hero />
      <HowItWorks />
      <MaterialsSection materials={materials} />
      <Faq />
      <ContactSection />
    </>
  );
}
