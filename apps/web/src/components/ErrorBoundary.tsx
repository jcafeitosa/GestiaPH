import { Component, type ErrorInfo, type ReactNode } from "react";
import { Button } from "@/ui/button";
import { Card, CardContent, CardFooter, CardHeader } from "@/ui/card";
import { esCO } from "@/locales/es-CO";

type Props = { children: ReactNode };
type State = { failed: boolean };

/** Catches render errors so one broken section does not blank the whole app. */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { failed: false };

  static getDerivedStateFromError(): State {
    return { failed: true };
  }

  componentDidCatch(error: unknown, info: ErrorInfo): void {
    console.error("Render error", error, info.componentStack);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    const t = esCO.errorBoundary;
    return (
      <Card role="alert" className="mx-auto w-full max-w-lg">
        <CardHeader>
          <h1 className="text-2xl font-semibold tracking-tight">{t.title}</h1>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">{t.lead}</p>
        </CardContent>
        <CardFooter>
          <Button className="min-h-11 md:min-h-9" onClick={() => window.location.reload()}>
            {t.retry}
          </Button>
        </CardFooter>
      </Card>
    );
  }
}
