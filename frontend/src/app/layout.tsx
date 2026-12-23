import type { Metadata } from "next";
import "./globals.css";
import "./chat-workspace.css";
import "./motion.css";
import AppShell from "@/components/AppShell";

export const metadata: Metadata = {
  title: "NEXUS AI Command Center",
  description: "Premium AI command center",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-bg text-text antialiased">
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
