export const ROLE_HELP = {
  Lead: "Can also invite people and change roles",
  Contributor: "Can add and change things",
  Viewer: "Can look around, but not change anything",
};

// A workspace has one owner, so Lead can't be given to somebody else.
export const ASSIGNABLE_ROLES = ["Contributor", "Viewer"];

export function splitInvitations(invitations) {
  return {
    pending: invitations.filter(({ status }) => status === "Pending"),
    answered: invitations.filter(({ status }) => status !== "Pending"),
  };
}
