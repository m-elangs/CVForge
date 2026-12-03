import { DatabaseZap } from 'lucide-react'
import { Logo } from '@/components/common/common'

export function SetupRequired() {
  return (
    <div className="flex min-h-screen items-center justify-center p-6">
      <div className="max-w-lg rounded-lg border border-border bg-card p-8 shadow-soft">
        <Logo className="mb-4" />
        <div className="mb-2 flex items-center gap-2 text-lg font-semibold"><DatabaseZap className="h-5 w-5 text-warning" /> Backend not configured</div>
        <p className="text-sm text-muted-foreground">
          CVForge needs a Supabase project to sign users in and store data. Set these public environment variables and restart the app:
        </p>
        <pre className="mt-3 overflow-x-auto rounded-md bg-muted p-3 text-xs">VITE_SUPABASE_URL=https://your-project.supabase.co{'\n'}VITE_SUPABASE_ANON_KEY=your-anon-or-publishable-key</pre>
        <p className="mt-3 text-sm text-muted-foreground">
          Then apply the SQL files in <code>supabase/migrations</code>. See the README for the full setup guide.
        </p>
      </div>
    </div>
  )
}
