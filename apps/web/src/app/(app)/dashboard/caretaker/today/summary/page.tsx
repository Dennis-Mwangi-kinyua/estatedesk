import { TODAY_PATHS } from "@/features/today/paths";
import { WorkspaceTodayPage, type TodayPageProps } from "@/features/today/today-page";

export const metadata = { title: "Today" };

export default function TodayPage(props: TodayPageProps) {
  return <WorkspaceTodayPage {...props} pathname={TODAY_PATHS.caretaker} />;
}
