import type { FamilyMember, FamilyMembership, FamilyRole } from '@/types/family';

export const roleLabels: Record<FamilyRole, string> = {
  owner: 'Trưởng gia đình',
  caregiver: 'Người chăm sóc',
  elderly: 'Người cao tuổi',
};

type State =
  | { screen: 'loading' }
  | { screen: 'error'; message: string }
  | { screen: 'choose'; families: FamilyMembership[] }
  | { screen: 'overview'; family: FamilyMembership };

type Action =
  | { type: 'loaded'; families: FamilyMembership[] }
  | { type: 'failed'; message: string }
  | { type: 'reload' }
  | { type: 'select'; id: string };

export const initialState: State = { screen: 'loading' };

export function familyReducer(state: State, action: Action): State {
  switch (action.type) {
    case 'reload':
      return initialState;
    case 'loaded':
      return { screen: 'choose', families: action.families };
    case 'failed':
      return { screen: 'error', message: action.message };
    case 'select': {
      if (state.screen !== 'choose') return state;
      const family = state.families.find(item => item.family_id === action.id);
      return family ? { screen: 'overview', family } : state;
    }
  }
}

export function canManage(self: FamilyMember, target: FamilyMember) {
  return self.role === 'owner' && target.role !== 'owner' && self.member_id !== target.member_id;
}

export function canTransfer(self: FamilyMember, target: FamilyMember) {
  return canManage(self, target) && target.role === 'caregiver';
}
