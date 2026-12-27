import './globals.css';
export const metadata = { title: 'Cégkereső – NAV adatok', description: 'Magyar cégek létszám és tevékenység szerint' };
export default function RootLayout({ children }) {
  return (<html lang="hu"><body>{children}</body></html>);
}
