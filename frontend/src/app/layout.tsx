// src/app/layout.tsx
import type { Metadata } from 'next';
import './globals.css';
import { AuthProvider } from '@/components/AuthProvider';

export const metadata: Metadata = {
  title: 'BudgetBuddy',
  description: 'Personal budgeting app',
};

export const dynamic = 'force-dynamic';

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Esta URL se resuelve en el servidor (Node) usando las env vars del contenedor
  // En Azure QA/PROD vas a setear API_URL diferente en cada Web App de FRONT.
  const apiUrl =
    process.env.API_URL ??
    process.env.NEXT_PUBLIC_API_BASE_URL ??
    'http://localhost:8000/api/v1';

  return (
    <html lang="en">
      <head>
        {/* Inyectamos una variable global como hacías en Angular: window.env.apiUrl */}
        <script
          dangerouslySetInnerHTML={{
            __html: `
              window.env = window.env || {};
              window.env.apiUrl = "${apiUrl}";
            `,
          }}
        />
      </head>
      <body>
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
