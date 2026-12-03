import { Component, type ErrorInfo, type ReactNode } from 'react'
import { AlertTriangle } from 'lucide-react'
import { Button } from '@/components/ui/button'

interface Props { children: ReactNode; resetKey?: string }
interface State { error: Error | null }

/** Catches render errors so one broken view never white-screens the app. Details are logged, not shown. */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null }

  static getDerivedStateFromError(error: Error): State { return { error } }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('UI error boundary caught:', error, info.componentStack)
  }

  componentDidUpdate(prev: Props) {
    if (prev.resetKey !== this.props.resetKey && this.state.error) this.setState({ error: null })
  }

  render() {
    if (!this.state.error) return this.props.children
    return (
      <div role="alert" className="mx-auto my-16 flex max-w-md flex-col items-center gap-3 rounded-lg border border-border bg-card p-8 text-center shadow-soft">
        <AlertTriangle className="h-8 w-8 text-destructive" aria-hidden />
        <h2 className="text-lg font-semibold">Something went wrong</h2>
        <p className="text-sm text-muted-foreground">An unexpected error occurred. Your saved data is safe.</p>
        <div className="flex gap-2">
          <Button onClick={() => this.setState({ error: null })}>Try again</Button>
          <Button variant="outline" onClick={() => window.location.assign(`${import.meta.env.BASE_URL}dashboard`)}>Go to dashboard</Button>
        </div>
      </div>
    )
  }
}
