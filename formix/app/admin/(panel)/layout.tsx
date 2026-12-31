import { redirect } from 'next/navigation';
import { AdminNav } from '@/components/admin/AdminNav';
import { getAdminUser } from '@/lib/auth';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Admin', robots: { index: false, follow: false } };

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const user = await getAdminUser();
  if (!user) redirect('/admin/login');
  return (
    <>
      <AdminNav email={user.email ?? ''} />
      <div className="container-x py-8">{children}</div>
    </>
  );
}
