import '@fontsource/dm-sans/latin-400.css';
import '@fontsource/dm-sans/latin-500.css';
import '@fontsource/dm-sans/latin-600.css';
import '@fontsource/dm-sans/latin-700.css';
import '@fontsource/rozha-one/latin-400.css';
import '@fontsource/mr-dafoe/latin-400.css';
import './globals.css';

export const metadata = { title: 'RR by Mahateer', robots: { index: false, follow: false } };
export const viewport = { themeColor: '#0B4A38', width: 'device-width', initialScale: 1 };
export default function Layout({ children }) {
  return <html lang="en"><body>{children}</body></html>;
}
