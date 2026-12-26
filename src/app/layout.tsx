import type { Metadata } from "next";
import "./globals.css";
import { Providers } from "@/components/providers";
import { AppShell } from "@/components/layout/AppShell";

export const metadata: Metadata = {
  title: "ResearchOS | Personal Academic Intelligence Workspace",
  description:
    "Integrate research projects, manuscripts, submission tracking, journal verification, intellectual property, and AI research planning.",
};

const themeInitScript = `
(function(){
  try {
    var saved = localStorage.getItem('researchos-theme');
    var dark = saved === 'dark' || (!saved && window.matchMedia('(prefers-color-scheme: dark)').matches);
    if (dark) document.documentElement.classList.add('dark');
    if (localStorage.getItem('researchos-lang') === 'id') {
      var root = document.documentElement;
      root.classList.add('lang-pending');
      setTimeout(function(){ root.classList.remove('lang-pending'); }, 4000);
    }
  } catch (e) {}
})();
`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="antialiased">
        <Providers>
          <AppShell>{children}</AppShell>
        </Providers>
      </body>
    </html>
  );
}
