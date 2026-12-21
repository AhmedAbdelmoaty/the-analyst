import { useEffect, useState, type FormEvent } from "react";
import { Link, Navigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { PhoneInput } from "@/components/auth/AuthUI";
import { toE164 } from "@/lib/phoneAuth";
import lockup from "@/assets/brand/the-analyst-lockup.png";
import "../admin.css";

const ERRORS: Record<string, string> = {
  invalid_credentials: "رقم الهاتف أو كلمة المرور غير صحيحة.",
  phone_not_confirmed: "رقم الهاتف غير مؤكد. أكمل التحقق من صفحة تسجيل الدخول أولًا.",
  rate_limited: "محاولات كثيرة. انتظر قليلًا ثم حاول مرة أخرى.",
  server_error: "تعذر تسجيل الدخول الآن. حاول مرة أخرى.",
};

/** Same phone + password account as the platform; only admin accounts continue. No sign-up here. */
export default function AdminLoginPage() {
  const { user, isAdmin, loading, signInWithPhone } = useAuth();
  const [dial, setDial] = useState("20");
  const [local, setLocal] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { document.title = "دخول لوحة التحكم · The Analyst"; }, []);

  if (!loading && user && isAdmin) return <Navigate to="/admin" replace />;
  const denied = !loading && !!user && !isAdmin;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const phone = toE164(dial, local);
    if (!phone) { setError("أدخل رقم واتساب صحيحًا."); return; }
    if (!password) { setError("أدخل كلمة المرور."); return; }
    setBusy(true); setError(null);
    const r = await signInWithPhone(phone, password);
    setBusy(false);
    if (r.error) setError(ERRORS[r.error] ?? ERRORS.server_error);
  };

  return <div className="adm-login">
    <section>
      <form onSubmit={submit} noValidate>
        <img className="lockup" src={lockup} alt="The Analyst" />
        <div className="intro">
          <h1>دخول لوحة التحكم</h1>
          <p>مخصص لمسؤولي المنصة. استخدم رقم الواتساب وكلمة المرور الخاصة بحسابك.</p>
        </div>
        <div className="row"><label htmlFor="adm-phone">رقم الواتساب</label><PhoneInput id="adm-phone" dial={dial} onDial={setDial} value={local} onChange={setLocal} /></div>
        <div className="row"><label htmlFor="adm-pass">كلمة المرور</label><input id="adm-pass" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} /></div>
        {(denied || error) && <p role="alert" className="alert">{denied ? "هذا الحساب لا يملك صلاحية الدخول إلى لوحة التحكم." : error}</p>}
        <button type="submit" className="submit" disabled={busy || loading}>{busy ? "جارٍ الدخول…" : "تسجيل الدخول"}</button>
        <div className="links"><Link to="/forgot-password">نسيت كلمة المرور؟</Link>{denied && <Link to="/games">العودة إلى المنصة</Link>}</div>
      </form>
    </section>
    <aside>
      <div>
        <span>لوحة التحكم</span>
        <p>كل ما يحدث على المنصة، في مكان واحد واضح.</p>
        <p>المستخدمون، والألعاب، والزيارات، والتصدير. لا يظهر هذا الرابط إلا لحسابات المسؤولين.</p>
      </div>
    </aside>
  </div>;
}
