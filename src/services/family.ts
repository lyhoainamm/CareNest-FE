import { supabase } from '@/services/supabase';
import type { FamilyInvitation, FamilyMember, FamilyMembership, MemberRole, InvitationPreview } from '@/types/family';

function isUuid(value: unknown): value is string {
  return typeof value === 'string' &&
    /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(value);
}

function isMembership(value: unknown): value is FamilyMembership {
  if (!value || typeof value !== 'object') return false;
  return 'family_id' in value && isUuid(value.family_id) &&
    'member_id' in value && isUuid(value.member_id) &&
    'family_name' in value && typeof value.family_name === 'string' && !!value.family_name.trim() &&
    'role' in value && (value.role === 'owner' || value.role === 'caregiver' || value.role === 'elderly');
}

type FamilyRpc =
  | ['list_my_families']
  | ['transfer_family_ownership', { p_family_id: string; p_member_id: string }]
  | ['leave_family' | 'dissolve_family', { p_family_id: string }]
  | ['list_family_members', { p_family_id: string }]
  | ['change_member_role', { p_family_id: string; p_member_id: string; p_role: MemberRole }]
  | ['remove_family_member', { p_family_id: string; p_member_id: string }]
  | ['create_family', { p_name: string }]
  | ['create_family_invitation', { p_family_id: string; p_role: 'caregiver' }]
  | ['preview_family_invitation' | 'accept_family_invitation', { p_code: string }]
  | ['revoke_family_invitation', { p_family_id: string; p_invitation_id: string }];

async function callFamilyRpc(...args: FamilyRpc): Promise<unknown> {
  if (!supabase) throw new Error('Chưa cấu hình Supabase.');

  const networkError = 'Không thể kết nối máy chủ. Vui lòng kiểm tra mạng.';
  let result;
  try {
    result = args.length === 2
      ? await supabase.rpc(args[0], args[1])
      : await supabase.rpc(args[0]);
  } catch {
    throw new Error(networkError);
  }
  const { data, error, status } = result;
  if (!error) return data;
  if (status === 0) throw new Error(networkError);
  if (status === 401 || error.code === 'PGRST301') {
    throw new Error('Phiên đăng nhập không hợp lệ. Vui lòng đăng nhập lại.');
  }
  if (status === 403 || error.code === '42501') {
    throw new Error('Bạn không có quyền thực hiện thao tác này.');
  }
  if (status === 429 || error.code === 'PT429') {
    throw new Error('Bạn đã thử quá nhiều lần. Vui lòng thử lại sau.');
  }
  if (args[0] === 'transfer_family_ownership') {
    throw new Error(error.code === '22023'
      ? 'Hãy chọn người chăm sóc đang hoạt động trong gia đình.'
      : 'Không thể chuyển quyền trưởng gia đình.');
  }
  if (args[0] === 'leave_family') throw new Error('Không thể rời gia đình. Vui lòng thử lại.');
  if (args[0] === 'dissolve_family') throw new Error('Không thể giải tán gia đình. Vui lòng thử lại.');
  if (args[0] === 'list_family_members') throw new Error('Không thể tải danh sách thành viên.');
  if (args[0] === 'change_member_role' || args[0] === 'remove_family_member') {
    throw new Error(error.code === '22023' ? 'Thành viên hoặc vai trò đã thay đổi.' : 'Không thể cập nhật thành viên.');
  }
  if (args[0].endsWith('_invitation')) {
    if (error.code === '55000') throw new Error('Dịch vụ lời mời chưa sẵn sàng.');
    if (error.code === '22023') throw new Error('Lời mời không còn hiệu lực.');
    throw new Error('Không thể xử lý lời mời. Vui lòng thử lại.');
  }
  throw new Error(args[0] === 'create_family'
    ? 'Không thể tạo gia đình. Vui lòng thử lại sau.'
    : 'Không thể tải danh sách gia đình. Vui lòng thử lại sau.');
}

export async function listMyFamilies(): Promise<FamilyMembership[]> {
  const data = await callFamilyRpc('list_my_families');
  if (!Array.isArray(data) || !data.every(isMembership)) {
    throw new Error('Danh sách gia đình không hợp lệ.');
  }
  return data;
}

export async function createFamily(name: string): Promise<string> {
  const trimmed = name.trim();
  if (!trimmed) throw new Error('Vui lòng nhập tên gia đình.');
  const id = await callFamilyRpc('create_family', { p_name: trimmed });
  if (!isUuid(id)) throw new Error('Mã định danh gia đình không hợp lệ.');
  return id;
}

export async function inviteCaregiver(familyId: string): Promise<FamilyInvitation> {
  const data = await callFamilyRpc('create_family_invitation', {
    p_family_id: familyId, p_role: 'caregiver',
  });
  const item = Array.isArray(data) && data.length === 1 ? data[0] : null;
  if (!isUuid(item?.invitation_id) || typeof item.code !== 'string' || !/^\d{6}$/.test(item.code)
    || typeof item.expires_at !== 'string' || !Number.isFinite(Date.parse(item.expires_at))) {
    throw new Error('Dữ liệu lời mời không hợp lệ.');
  }
  return item;
}

const unavailable = 'Mã không hợp lệ, đã hết hạn, đã dùng, bị thu hồi hoặc bạn đã là thành viên.';

export async function previewInvitation(code: string): Promise<InvitationPreview> {
  const data = await callFamilyRpc('preview_family_invitation', { p_code: code });
  if (!data || typeof data !== 'object' || !('family_name' in data)
    || typeof data.family_name !== 'string' || !data.family_name.trim()
    || !('role' in data) || data.role !== 'caregiver') throw new Error(unavailable);
  return { family_name: data.family_name, role: data.role };
}

export async function acceptInvitation(code: string): Promise<string> {
  const id = await callFamilyRpc('accept_family_invitation', { p_code: code });
  if (!isUuid(id)) throw new Error(unavailable);
  return id;
}

export async function revokeInvitation(familyId: string, invitationId: string): Promise<void> {
  await callFamilyRpc('revoke_family_invitation', {
    p_family_id: familyId, p_invitation_id: invitationId,
  });
}

export async function listFamilyMembers(familyId: string): Promise<FamilyMember[]> {
  const data = await callFamilyRpc('list_family_members', { p_family_id: familyId });
  if (!Array.isArray(data) || !data.every(row =>
    isUuid(row?.member_id) && (row.full_name === null || typeof row.full_name === 'string') &&
    (row.role === 'owner' || row.role === 'caregiver' || row.role === 'elderly')
  )) throw new Error('Danh sách thành viên không hợp lệ.');
  return data;
}

export async function changeMemberRole(familyId: string, memberId: string, role: MemberRole) {
  await callFamilyRpc('change_member_role', {
    p_family_id: familyId, p_member_id: memberId, p_role: role,
  });
}

export async function removeFamilyMember(familyId: string, memberId: string) {
  await callFamilyRpc('remove_family_member', { p_family_id: familyId, p_member_id: memberId });
}

export async function transferFamilyOwnership(familyId: string, memberId: string): Promise<void> {
  await callFamilyRpc('transfer_family_ownership', { p_family_id: familyId, p_member_id: memberId });
}

export async function leaveFamily(familyId: string): Promise<void> {
  await callFamilyRpc('leave_family', { p_family_id: familyId });
}

export async function dissolveFamily(familyId: string): Promise<void> {
  await callFamilyRpc('dissolve_family', { p_family_id: familyId });
}
