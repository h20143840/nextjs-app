import "../styles/globals.css";
import Sidebar from "../components/Sidebar";

export const metadata = {
  title: {
    default: "MyJamJar",
    template: "%s | MyJamJar",
  },
  description: "Project management app built with Next.js",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en-AU">
      <body className="flex min-h-screen flex-col bg-page text-body antialiased md:flex-row">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-surface focus:px-4 focus:py-2 focus:font-medium focus:text-heading focus:shadow-lg"
        >
          Skip to main content
        </a>
        <Sidebar />
        <div className="flex min-w-0 flex-1 flex-col">
          <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 md:px-8">
            {children}
          </main>
          <footer className="border-t border-border bg-surface py-4 text-center text-sm text-muted">
            MyJamJar &copy; {new Date().getFullYear()}
          </footer>
        </div>
      </body>
    </html>
  );
}
