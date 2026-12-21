import Game from "@/features/training-evaluation/Game";
import { useAuth } from "@/contexts/AuthContext";

export default function TrainingEvaluationRoute() {
  const { user } = useAuth();
  if (!user) return null;
  return <Game userId={user.id} />;
}
