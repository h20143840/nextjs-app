import "../styles/globals.css";
import Sidebar from "../components/Sidebar";

export const metadata = {
  title: "MyJamJar",
  description: "Project management app built with Next.js",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className="flex min-h-screen bg-slate-50 text-slate-800 antialiased">
        <Sidebar />
        <div className="flex min-w-0 flex-1 flex-col">
          <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 md:px-8">
            {children}
          </main>
          <footer className="border-t border-slate-200 bg-white py-4 text-center text-sm text-slate-500">
            MyJamJar &copy; {new Date().getFullYear()}
          </footer>
        </div>
      </body>
    </html>
  );
}
