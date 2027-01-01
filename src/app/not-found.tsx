import { ButtonLink } from "@/components/ui/button-link";

export default function NotFoundPage() {
  return (
    <main className="flex flex-col items-start gap-4 p-4 md:p-6">
      <h1 className="type-h1">Page not found</h1>
      <p>Check the address, or go back to the start.</p>
      <ButtonLink href="/">Go to the start</ButtonLink>
    </main>
  );
}
