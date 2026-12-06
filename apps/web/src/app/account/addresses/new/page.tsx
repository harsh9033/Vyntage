import { NewAddressForm } from "@/components/NewAddressForm";

export default async function NewAddressPage({ searchParams }: { searchParams: Promise<{ returnTo?: string }> }) {
  const { returnTo } = await searchParams;
  return <NewAddressForm returnTo={returnTo ?? ""} />;
}
