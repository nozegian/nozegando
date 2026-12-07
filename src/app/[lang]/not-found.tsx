import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col items-start justify-center gap-4 px-5 py-24">
      <h1 className="text-3xl font-semibold">404</h1>
      <Link href="/" className="text-accent underline">Nozegando</Link>
    </main>
  );
}
