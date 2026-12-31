'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Logo } from '@/components/Logo';
import { LangSwitch } from '@/components/SiteHeader';
import { useI18n } from '@/components/LanguageProvider';
import { Field, Spinner } from '@/components/ui';

export function LoginForm() {
  const { t } = useI18n();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState(false);
  async function go(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true); setErr(false);
    const r = await fetch('/api/admin/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }) }).catch(() => null);
    if (r?.ok) { router.replace('/admin'); router.refresh(); } else { setErr(true); setLoading(false); }
  }
  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <div className="absolute end-4 top-4"><LangSwitch /></div>
      <form onSubmit={go} className="panel w-full max-w-sm space-y-4 p-7">
        <Logo />
        <h1 className="pt-2 text-xl font-semibold">{t.admin.login.title}</h1>
        <Field label={t.admin.login.email}><input className="input" dir="ltr" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required /></Field>
        <Field label={t.admin.login.password}><input className="input" dir="ltr" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required /></Field>
        {err && <p role="alert" className="text-sm text-red-400">{t.admin.login.error}</p>}
        <button className="btn-primary w-full" disabled={loading}>{loading && <Spinner />} {t.admin.login.submit}</button>
      </form>
    </div>
  );
}
