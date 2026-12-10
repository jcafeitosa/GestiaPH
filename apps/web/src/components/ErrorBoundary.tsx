import { Component, type ErrorInfo, type ReactNode } from "react";
import { esCO } from "../locales/es-CO.ts";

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
      <section className="page" role="alert">
        <h1>{t.title}</h1>
        <p>{t.lead}</p>
        <button type="button" onClick={() => window.location.reload()}>
          {t.retry}
        </button>
      </section>
    );
  }
}
