import { PageHeader } from "@/components/app-shell";
import { ProfileEditor } from "@/components/profile-editor";

export default function ProfilePage() {
  return (
    <>
      <PageHeader title="个人资料" description="维护自己的联系方式、昵称和真实姓名。" />
      <ProfileEditor />
    </>
  );
}
