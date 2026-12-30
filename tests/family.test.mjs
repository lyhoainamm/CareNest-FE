import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import test from 'node:test';

// Replace only the native Supabase module in this Node test process.
const stub = 'data:text/javascript,export let supabase; export function setClient(value){supabase=value}';
const hooks = registerHooks({
  resolve(name, context, next) {
    if (name === '@/services/supabase') return { url: stub, shortCircuit: true };
    return next(name, context);
  },
});
const { setClient } = await import(stub);
const { transferFamilyOwnership, leaveFamily, dissolveFamily,
  listFamilyMembers, changeMemberRole, removeFamilyMember, listMyFamilies, createFamily, inviteCaregiver, previewInvitation, acceptInvitation, revokeInvitation } = await import('../src/services/family.ts');
hooks.deregister();

const id = '12345678-1234-4321-8123-123456789abc';

test('list accepts all three roles and empty results', async () => {
  const data = ['owner', 'caregiver', 'elderly'].map(role => ({
    family_id: id, family_name: 'CareNest', member_id: id, role,
  }));
  setClient({ rpc: async (...args) => {
    assert.deepEqual(args, ['list_my_families']);
    return { data };
  } });
  assert.deepEqual(await listMyFamilies(), data);
  setClient({ rpc: async () => ({ data: [] }) });
  assert.deepEqual(await listMyFamilies(), []);
});

test('creation trims the name and returns a scalar UUID', async () => {
  let calls = 0;
  setClient({ rpc: async (...args) => {
    calls++;
    assert.deepEqual(args, ['create_family', { p_name: 'Nhà mình' }]);
    return { data: id };
  } });
  await assert.rejects(createFamily('  '), /tên gia đình/);
  assert.equal(await createFamily(' Nhà mình '), id);
  assert.equal(calls, 1);
});

test('invalid responses and unsupported roles fail', async () => {
  setClient({ rpc: async () => ({ data: [
    { family_id: id, family_name: 'A', member_id: id, role: 'admin' },
  ] }) });
  await assert.rejects(listMyFamilies(), /không hợp lệ/);
  await assert.rejects(createFamily('A'), /không hợp lệ/);
});

test('configuration, authorization and network errors are localized', async () => {
  setClient(null);
  await assert.rejects(listMyFamilies(), /cấu hình/);
  setClient({ rpc: async () => ({ error: { code: '42501' } }) });
  await assert.rejects(createFamily('A'), /quyền/);
  setClient({ rpc: async () => { throw new TypeError(); } });
  await assert.rejects(listMyFamilies(), /kết nối/);
});

test('invitation RPCs preserve leading zeros and preview never accepts', async () => {
  const invite = { invitation_id: id, code: '001234', expires_at: '2030-01-01T00:00:00Z' };
  const preview = { family_name: 'A', role: 'caregiver' };
  const calls = [];
  const responses = [[invite], preview, id, null];
  setClient({ rpc: async (...args) => {
    calls.push(args);
    return { data: responses.shift() };
  } });
  assert.deepEqual(await inviteCaregiver(id), invite);
  assert.deepEqual(await previewInvitation(invite.code), preview);
  assert.deepEqual(calls, [
    ['create_family_invitation', { p_family_id: id, p_role: 'caregiver' }],
    ['preview_family_invitation', { p_code: invite.code }],
  ]);
  assert.equal(await acceptInvitation(invite.code), id);
  await revokeInvitation(id, invite.invitation_id);
  assert.deepEqual(calls.slice(2), [
    ['accept_family_invitation', { p_code: invite.code }],
    ['revoke_family_invitation', { p_family_id: id, p_invitation_id: id }],
  ]);
});

test('invalid, unavailable and rate limited invitations cannot succeed', async () => {
  setClient({ rpc: async () => ({ data: null }) });
  await assert.rejects(inviteCaregiver(id), /không hợp lệ/);
  await assert.rejects(previewInvitation('001234'), /hết hạn/);
  await assert.rejects(acceptInvitation('001234'), /thu hồi/);
  setClient({ rpc: async () => ({ data: { family_name: 'A', role: 'owner' } }) });
  await assert.rejects(previewInvitation('001234'), /không hợp lệ/);
  setClient({ rpc: async () => ({ error: { code: 'PT429' } }) });
  await assert.rejects(acceptInvitation('001234'), /quá nhiều/i);
});

test('member RPCs use membership IDs and accept missing names', async () => {
  const member = { member_id: '32345678-1234-4321-8123-123456789abc', full_name: null, role: 'elderly' };
  const calls = [];
  setClient({ rpc: async (...args) => {
    calls.push(args);
    return { data: calls.length === 1 ? [member] : null };
  } });
  assert.deepEqual(await listFamilyMembers(id), [member]);
  await changeMemberRole(id, member.member_id, 'caregiver');
  await removeFamilyMember(id, member.member_id);
  const target = { p_family_id: id, p_member_id: member.member_id };
  assert.deepEqual(calls, [
    ['list_family_members', { p_family_id: id }],
    ['change_member_role', { ...target, p_role: 'caregiver' }],
    ['remove_family_member', target],
  ]);
});

test('membership changes surface lost permissions and invalid lists', async () => {
  setClient({ rpc: async () => ({ error: { code: '42501' } }) });
  await assert.rejects(changeMemberRole(id, id, 'elderly'), /quyền/);
  await assert.rejects(removeFamilyMember(id, id), /quyền/);
  setClient({ rpc: async () => ({ data: [{ member_id: id, role: 'admin', full_name: 'A' }] }) });
  await assert.rejects(listFamilyMembers(id), /không hợp lệ/);
});

test('only current owner manages other non-owner members', async () => {
  const { canManage } = await import('../src/features/family/state.ts');
  const owner = { member_id: 'a', role: 'owner' };
  const other = { member_id: 'b', role: 'caregiver' };
  assert.equal(canManage(owner, other), true);
  assert.equal(canManage(owner, { ...other, role: 'elderly' }), true);
  assert.equal(canManage(owner, { ...other, member_id: 'a' }), false);
  assert.equal(canManage(other, owner), false);
  assert.equal(canManage({ ...owner, role: 'elderly' }, other), false);
});

test('ownership transfer, leave and dissolution use only family and membership IDs', async () => {
  const calls = [];
  const member = '32345678-1234-4321-8123-123456789abc';
  setClient({ rpc: async (...args) => { calls.push(args); return { data: null }; } });
  await transferFamilyOwnership(id, member);
  await leaveFamily(id);
  await dissolveFamily(id);
  assert.deepEqual(calls, [
    ['transfer_family_ownership', { p_family_id: id, p_member_id: member }],
    ['leave_family', { p_family_id: id }],
    ['dissolve_family', { p_family_id: id }],
  ]);
});

test('family actions report changed permissions, invalid targets and connection failures', async () => {
  setClient({ rpc: async () => ({ error: { code: '42501' } }) });
  await assert.rejects(dissolveFamily(id), /quyền/);
  await assert.rejects(leaveFamily(id), /quyền/);
  setClient({ rpc: async () => ({ error: { code: '22023' } }) });
  await assert.rejects(transferFamilyOwnership(id, id), /người chăm sóc/);
  setClient({ rpc: async () => { throw new TypeError(); } });
  await assert.rejects(leaveFamily(id), /kết nối/);
});

test('transfer action is visible only to owner for another caregiver', async () => {
  const { canTransfer } = await import('../src/features/family/state.ts');
  const owner = { member_id: 'a', role: 'owner' };
  const caregiver = { member_id: 'b', role: 'caregiver' };
  assert.equal(canTransfer(owner, caregiver), true);
  assert.equal(canTransfer(owner, { ...caregiver, role: 'elderly' }), false);
  assert.equal(canTransfer(owner, { ...caregiver, member_id: 'a' }), false);
  assert.equal(canTransfer(caregiver, { ...owner, role: 'caregiver' }), false);
});
