import { PageHead } from "../AdminShell";
import AdminFeedback from "@/features/feedback/AdminFeedback";

export default function FeedbackPage() {
  return <>
    <PageHead title="آراء اللاعبين" />
    <section className="adm-card adm-feedback"><AdminFeedback /></section>
  </>;
}
