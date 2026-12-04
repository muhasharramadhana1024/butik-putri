import type { Metadata } from 'next';
import { Playfair_Display, Plus_Jakarta_Sans } from 'next/font/google';
import './globals.css';
import { AuthProvider } from '@/context/AuthContext';
import { ThemeProvider } from '@/context/ThemeContext';
import { LanguageProvider } from '@/context/LanguageContext';
import { Navbar } from '@/components/Navbar';
import { Footer } from '@/components/Footer';

const playfair = Playfair_Display({
  subsets: ['latin'],
  variable: '--font-playfair',
  display: 'swap',
});

const jakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  variable: '--font-jakarta',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'BUTIK PUTRI — Refined Women’s Fashion Boutique',
  description:
    'Discover timeless dresses, tailored blouses, and feminine elegance at BUTIK PUTRI.',
  openGraph: {
    title: 'BUTIK PUTRI — Women’s Fashion Boutique',
    description:
      'Refined feminine silhouettes crafted in soft ivory, dusty rose, and champagne.',
    type: 'website',
  },
};

const themeInitScript = `
(function() {
  try {
    var t = localStorage.getItem('bp_theme');
    if (t === 'dark') document.documentElement.classList.add('dark');
    var l = localStorage.getItem('bp_locale');
    if (l === 'en' || l === 'id') document.documentElement.lang = l;
  } catch (e) {}
})();
`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="id"
      suppressHydrationWarning
      className={`${playfair.variable} ${jakarta.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="min-h-screen bg-ivory-100 font-sans text-espresso-900 antialiased flex flex-col dark:bg-[#161211] dark:text-[#F5EDE8]">
        <ThemeProvider>
          <LanguageProvider>
            <AuthProvider>
              <Navbar />
              <main className="flex-1">{children}</main>
              <Footer />
            </AuthProvider>
          </LanguageProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
