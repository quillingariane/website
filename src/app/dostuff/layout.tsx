import { DoStuffProvider } from "@/components/dostuff/DoStuffContext";

export default function DoStuffLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <DoStuffProvider>{children}</DoStuffProvider>;
}