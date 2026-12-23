'use client';

import Link from 'next/link';
import AppShell from '@/components/AppShell';

export default function AccesoRestringido({ title, modulo }) {
  return (
    <AppShell title={title}>
      <div
        style={{
          minHeight: '60vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '20px',
        }}
      >
        <div
          style={{
            background: 'var(--surface)',
            border: '1.5px solid var(--border)',
            borderRadius: '22px',
            maxWidth: '430px',
            width: '100%',
            padding: '32px 28px',
            textAlign: 'center',
            boxShadow: 'var(--shadow-sm)',
          }}
        >
          <div
            style={{
              width: '58px',
              height: '58px',
              borderRadius: '50%',
              margin: '0 auto 14px',
              background: 'linear-gradient(135deg, var(--rose-pale), var(--lav-pale))',
              color: 'var(--rose-deep)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="26" height="26">
              <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
              <path d="M7 11V7a5 5 0 0 1 10 0v4" />
            </svg>
          </div>
          <div style={{ fontSize: '18px', fontWeight: 700, color: 'var(--navy)', marginBottom: '8px' }}>
            Acceso restringido
          </div>
          <div style={{ fontSize: '13px', color: 'var(--text-mid)', lineHeight: 1.55, marginBottom: '22px' }}>
            Tu cuenta tiene rol de <strong>Usuario</strong> y no cuenta con permisos para ver{' '}
            <strong>{modulo}</strong>. Esta sección es exclusiva para administradores.
          </div>
          <Link href="/" className="btn btn-primary">
            ← Volver al Dashboard
          </Link>
        </div>
      </div>
    </AppShell>
  );
}
