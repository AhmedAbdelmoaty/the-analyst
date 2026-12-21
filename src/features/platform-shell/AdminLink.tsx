import { Link } from 'react-router-dom';
import { LayoutDashboard } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';

/** Top-bar shortcut to the dashboard, shown to admins only. */
export default function AdminLink({ className = 'platform-button' }: { className?: string }) {
  const { isAdmin } = useAuth();
  if (!isAdmin) return null;
  return <Link className={className} to="/admin"><LayoutDashboard aria-hidden="true" className="h-4 w-4" />لوحة التحكم</Link>;
}
