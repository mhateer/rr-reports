import '@fontsource/rozha-one/latin-400.css';
import '@fontsource/mr-dafoe/latin-400.css';
import '@fontsource/hind/latin-400.css';
import '@fontsource/hind/latin-500.css';
import '@fontsource/hind/latin-600.css';
import './globals.css';

export const metadata = { title: 'RR by Mahateer', robots: { index: false, follow: false } };
export const viewport = { themeColor: '#EFF4F0' };
export default function Layout({ children }) {
  return <html lang="en"><body>{children}</body></html>;
}
