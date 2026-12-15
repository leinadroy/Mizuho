import type { Metadata } from "next";
import { Poppins } from "next/font/google";
import { Logo } from "@/components/logo";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Login" };

/** Font yang sama dengan halaman login aplikasi lama. */
const poppins = Poppins({ subsets: ["latin"], weight: ["400", "700"], display: "swap" });

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const sp = await searchParams;
  const next = typeof sp.next === "string" ? sp.next : undefined;
  return (
    <main className={`${poppins.className} flex min-h-svh items-start justify-center bg-[#eef5f9] bg-[url(/login-bg.jpg)] bg-cover bg-center px-4 pt-[13vh] text-[#444]`}>
      {/* Panel login meniru aplikasi lama: putih 400px, garis & bayangan cyan, font Poppins. */}
      <div className="w-full max-w-[400px] rounded-[6px] border border-[#00cce8] bg-white py-[35px] shadow-[0_0_14px_0_#91ddf3]">
        <Logo className="mx-auto mb-8 h-[70px]" priority />
        <div className="mx-auto w-[290px] max-w-[calc(100%-2.5rem)]">
          <LoginForm next={next} expired={sp.expired === "1"} />
        </div>
      </div>
    </main>
  );
}
