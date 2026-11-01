import Link from "next/link";
export default function NotFound() {
  return (
    <main className="boot">
      <h1>A little out of place.</h1>
      <p>This page doesn’t exist. Your workspace is right here.</p>
      <Link className="button primary" href="/">
        Back to documents
      </Link>
    </main>
  );
}
