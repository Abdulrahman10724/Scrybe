import { useMemo } from "react";
import { UserRound } from "lucide-react";

import { getMemberName } from "@/lib/person-color";
import { FieldMenu } from "./FieldMenu";
import { MemberAvatar } from "./MemberAvatar";

const NOBODY = {
  value: null,
  label: "Nobody yet",
  icon: <UserRound aria-hidden="true" className="h-4 w-4 shrink-0" />,
};

export function MemberSelector({ value, members, onChange, disabled, compact }) {
  const options = useMemo(
    () => [
      NOBODY,
      ...members.map((member) => ({
        value: member.userId || member.id,
        label: getMemberName(member),
        icon: <MemberAvatar member={member} className="-my-1" />,
      })),
    ],
    [members],
  );

  return (
    <FieldMenu label="Assigned to" value={value} options={options} onChange={onChange} disabled={disabled} compact={compact} iconOnly />
  );
}
