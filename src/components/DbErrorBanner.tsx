import { DatabaseZap } from "lucide-react";

export function DbErrorBanner({ message }: { message: string }) {
  return (
    <div
      role="alert"
      className="rounded-2xl border border-rose-200 bg-rose-50 p-5 text-rose-900"
    >
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-rose-600">
          <DatabaseZap className="h-5 w-5" />
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="text-base font-semibold">Database Connection Error</h2>
          <p className="mt-1 text-sm leading-relaxed text-rose-800">
            {message}
          </p>
          <p className="mt-2 text-xs text-rose-700">
            Verify <code className="rounded bg-rose-100 px-1.5 py-0.5 font-mono">MONGODB_URI</code> in{" "}
            <code className="rounded bg-rose-100 px-1.5 py-0.5 font-mono">.env.local</code> and make sure your MongoDB server allows connections from this network.
          </p>
        </div>
      </div>
    </div>
  );
}
