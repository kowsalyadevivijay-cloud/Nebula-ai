import { Component } from "react";
import { AlertTriangle, RefreshCw, Copy, Check } from "lucide-react";

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, message: "", stack: "", copied: false };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      message: error?.message || "An unexpected UI error occurred.",
      stack: error?.stack || "",
    };
  }

  componentDidCatch(error) {
    console.error("[ui] Caught by ErrorBoundary:", error);
  }

  handleReload = () => {
    window.location.reload();
  };

  handleCopy = async () => {
    const details = `${this.state.message}\n\n${this.state.stack}`.trim();
    try {
      await navigator.clipboard.writeText(details);
      this.setState({ copied: true });
      setTimeout(() => this.setState({ copied: false }), 1600);
    } catch {
      // Ignore clipboard failures in restricted contexts.
    }
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="nebula-bg flex min-h-screen w-full items-center justify-center bg-[#070818] p-4 text-slate-100">
        <div className="glass-strong w-full max-w-lg rounded-3xl border border-rose-500/30 p-7 text-center shadow-2xl">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-500/15 text-rose-400">
            <AlertTriangle className="h-6 w-6" />
          </div>
          <h1 className="text-lg font-bold tracking-tight text-white">
            Nebula AI encountered a runtime error
          </h1>
          <p className="mt-2 break-words rounded-xl border border-white/10 bg-black/40 px-3 py-2.5 text-left font-mono text-xs leading-relaxed text-rose-300">
            {this.state.message}
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={this.handleReload}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white shadow-md transition hover:bg-sky-400"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Reload App</span>
            </button>
            <button
              type="button"
              onClick={this.handleCopy}
              className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-xs font-semibold text-slate-200 transition hover:border-sky-500/40 hover:text-sky-300"
            >
              {this.state.copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-sky-400" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  <span>Copy Error</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    );
  }
}
