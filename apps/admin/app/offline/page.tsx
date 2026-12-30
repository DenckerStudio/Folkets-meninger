export default function OfflinePage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-4 px-6 text-center">
      <h1 className="text-xl font-semibold text-foreground">Du er offline</h1>
      <p className="text-muted-foreground">
        FM Admin trenger nett for admin-data. Koble til igjen og last siden på nytt.
      </p>
    </main>
  );
}