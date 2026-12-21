import "./admin/mock-supabase";
import { createRoot } from "react-dom/client";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import "../src/index.css";
import "../src/contexts/AuthContext";
import AdminShell from "../src/features/admin/AdminShell";
import AdminLogin from "../src/features/admin/pages/AdminLoginPage";
import Overview from "../src/features/admin/pages/OverviewPage";
import Users from "../src/features/admin/pages/UsersPage";
import Profile from "../src/features/admin/pages/UserProfilePage";
import Games from "../src/features/admin/pages/GamesPage";
import Visits from "../src/features/admin/pages/VisitsPage";
import Feedback from "../src/features/admin/pages/FeedbackPage";

// Visual check of the admin pages with sample data: no sign-in, no network RPCs.
const Ctx = (globalThis as unknown as { __taAuthContext: React.Context<unknown> }).__taAuthContext;
const page = new URLSearchParams(location.search).get("page") ?? "/admin";
const admin = !page.startsWith("/admin/login");
const auth = { user: admin ? { id: "harness" } : null, session: null, profile: { first_name: "أحمد" }, loading: false, isAdmin: admin, signInWithPhone: async () => ({ error: "invalid_credentials" }), signOut: async () => {}, updateProfile: async () => ({ error: null }) };
createRoot(document.getElementById("root")!).render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <Ctx.Provider value={auth}>
      <MemoryRouter initialEntries={[page]}>
        <Routes>
          <Route path="/admin/login" element={<AdminLogin />} />
          <Route path="/admin" element={<AdminShell />}>
            <Route index element={<Overview />} /><Route path="users" element={<Users />} /><Route path="users/:id" element={<Profile />} />
            <Route path="games" element={<Games />} /><Route path="visits" element={<Visits />} /><Route path="feedback" element={<Feedback />} />
          </Route>
        </Routes>
      </MemoryRouter>
    </Ctx.Provider>
  </QueryClientProvider>,
);
