import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Horario Duo Sync — Horario Semanal Compartido en Tiempo Real',
  description:
    'Sincroniza tu horario semanal entre 2 personas en vivo sin registro, detecta tiempo libre en común y comparte actualizaciones por WhatsApp en 1 clic.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" className="dark h-full antialiased" suppressHydrationWarning>
      <body className="min-h-full flex flex-col selection:bg-cyan-500/30 selection:text-cyan-200">
        {children}
      </body>
    </html>
  );
}
