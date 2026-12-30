export type FamilyRole = 'owner' | 'caregiver' | 'elderly';

export type FamilyMembership = {
  family_id: string;
  family_name: string;
  member_id: string;
  role: FamilyRole;
};

export type FamilyInvitation = {
  invitation_id: string;
  code: string;
  expires_at: string;
};

export type InvitationPreview = {
  family_name: string;
  role: 'caregiver';
};

export type MemberRole = Exclude<FamilyRole, 'owner'>;

export type FamilyMember = {
  member_id: string;
  full_name: string | null;
  role: FamilyRole;
};
