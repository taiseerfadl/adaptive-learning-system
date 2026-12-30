import { ProfileView } from "@/components/profile/profile-view";
import { InstitutionSectionNav } from "@/components/institution";

export default function InstitutionProfilePage() {
  return (
    <div className="space-y-6 font-sans">
      <InstitutionSectionNav section="institution" />
      <ProfileView />
    </div>
  );
}
