import { getRole } from '../lib/auth';
import { getRows } from '../lib/db';
import Home from '../components/Home';
import Dashboard from '../components/Dashboard';
import Admin from '../components/Admin';

export const dynamic = 'force-dynamic';

export default async function Page() {
  let role; let rows;
  try {
    role = await getRole();
    if (role) rows = await getRows();
  } catch (e) {
    console.error(e);
    return (
      <main className="page status-page">
        <h1>RR by Mahateer</h1>
        <p>The records can’t be opened right now. Try again in a minute. If you run this site, the reason is in the Vercel logs.</p>
      </main>
    );
  }
  if (!role) return <Home />;
  const whatsapp = (process.env.WHATSAPP_NUMBER || '923041276970').replace(/\D/g, '');
  const props = { rows, whatsapp, readAt: new Date().toISOString() };
  return role === 'admin' ? <Admin {...props} /> : <Dashboard {...props} />;
}
