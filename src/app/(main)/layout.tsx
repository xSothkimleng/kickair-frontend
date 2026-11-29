import Footer from "@/components/layout/main/Footer";
import Navbar from "@/components/layout/main/navbar";
import GlobalNotificationToast from "@/components/layout/GlobalNotificationToast";
import FooterGate from "@/components/layout/main/FooterGate";

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <div>
      <Navbar />
      <GlobalNotificationToast />
      {children}
      <FooterGate><Footer /></FooterGate>
    </div>
  );
}
