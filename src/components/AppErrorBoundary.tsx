import { Component, type ReactNode } from "react";
import { isChunkLoadError, reloadOnce } from "@/lib/chunkRecovery";

type Props = { children: ReactNode; resetKey: string };
type State = { error: Error | null; reloading: boolean };

const loading = <div className="auth-theme flex min-h-[100dvh] items-center justify-center bg-background text-muted-foreground">جاري التحميل...</div>;

/**
 * Keeps a failed page from leaving the player on a blank black screen. A file that failed to load is reloaded
 * silently; the message only appears when the player's connection is the problem, and it retries by itself as
 * soon as the connection returns.
 */
export default class AppErrorBoundary extends Component<Props, State> {
  state: State = { error: null, reloading: false };
  static getDerivedStateFromError(error: Error): Partial<State> { return { error }; }
  componentDidCatch(error: Error) {
    console.error("[app] page failed", error);
    if (isChunkLoadError(error) && reloadOnce()) this.setState({ reloading: true });
  }
  componentDidMount() { window.addEventListener("online", this.retryWhenOnline); }
  componentWillUnmount() { window.removeEventListener("online", this.retryWhenOnline); }
  componentDidUpdate(prev: Props) {
    if (prev.resetKey !== this.props.resetKey && this.state.error) this.setState({ error: null, reloading: false });
  }
  retryWhenOnline = () => { if (this.state.error) window.location.reload(); };
  render() {
    const { error, reloading } = this.state;
    if (!error) return this.props.children;
    if (reloading) return loading;
    // A file that would not download is a connection problem; anything else is a page error.
    const network = isChunkLoadError(error) || navigator.onLine === false;
    return (
      <main dir="rtl" className="auth-theme flex min-h-[100dvh] flex-col items-center justify-center gap-5 bg-background px-6 text-center text-foreground">
        <h1 className="text-xl font-extrabold">{network ? "النت عندك ضعيف أو فاصل" : "الصفحة ما فتحتش"}</h1>
        <p className="max-w-xs text-sm leading-7 text-muted-foreground">{network ? "اتأكد إن النت شغال. أول ما يرجع هنكمّل لوحدنا من نفس المكان، أو اضغط «حاول تاني»." : "اضغط «حاول تاني» وهتكمّل من نفس المكان؛ تقدّمك محفوظ."}</p>
        <div className="flex w-full max-w-xs flex-col gap-3">
          <button type="button" onClick={() => window.location.reload()} className="min-h-12 rounded-xl bg-gradient-to-b from-[#c0272e] to-[#A61E25] px-5 font-extrabold text-white shadow-[0_5px_0_#5e0e12]">حاول تاني</button>
          <button type="button" onClick={() => window.location.assign("/app")} className="min-h-12 rounded-xl border-2 border-[#A61E25] px-5 font-extrabold text-[#A61E25]">العودة للألعاب</button>
        </div>
      </main>
    );
  }
}
