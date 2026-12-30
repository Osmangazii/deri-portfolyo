import type { Metadata } from "next";
import AccountDashboard from "@/components/account/AccountDashboard";
import AuthPanel from "@/components/account/AuthPanel";
import { getCurrentCustomer } from "@/lib/customer-auth";
import { getPersistentCart } from "@/services/customerService";

export const metadata: Metadata = { title: "Hesabım" };

type AccountPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function AccountPage({ searchParams }: AccountPageProps) {
  const sp = await searchParams;
  const rawError = sp.error;
  const oauthError = typeof rawError === "string" ? rawError : undefined;
  const customer = await getCurrentCustomer();

  if (!customer) {
    return (
      <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col px-4 pb-20 pt-24 sm:px-6 sm:pt-32 lg:px-8">
        <AuthPanel oauthError={oauthError} />
      </main>
    );
  }

  const cart = await getPersistentCart(customer.id);

  return (
    <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col px-4 pb-20 pt-24 sm:px-6 sm:pt-32 lg:px-8">
      <AccountDashboard customer={customer} cart={cart} />
    </main>
  );
}
