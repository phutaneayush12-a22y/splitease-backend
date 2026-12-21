import mongoose from "mongoose";
import type { ClientSession } from "mongoose";
import { groupRepository } from "../../repositories/group.repository.js";
import { userRepository } from "../../repositories/user.repository.js";
import { ApiError } from "../../utils/api-error.js";
import { publicUser } from "../auth/auth.service.js";

export type GroupRecord = NonNullable<Awaited<ReturnType<typeof groupRepository.findById>>>;

type MemberProfiles = ReadonlyMap<string, ReturnType<typeof publicUser>>;

function publicGroup(group: GroupRecord, profiles: MemberProfiles) {
  return {
    id: group._id.toString(),
    name: group.name,
    description: group.description,
    createdBy: group.createdBy.toString(),
    members: group.members.flatMap(member => profiles.get(member.toString()) ?? []),
    createdAt: group.createdAt,
    updatedAt: group.updatedAt,
  };
}

async function memberProfiles(groups: GroupRecord[]): Promise<MemberProfiles> {
  const ids = new Set(groups.flatMap(group => group.members.map(member => member.toString())));
  const users = await userRepository.findMembers([...ids]);
  return new Map(users.map(user => [user._id.toString(), publicUser(user)]));
}

export function requireGroupMember(group: GroupRecord | null, userId: string): GroupRecord {
  if (!group) throw new ApiError(404, "Group not found.");
  if (!group.members.some(member => member.toString() === userId)) {
    throw new ApiError(403, "Group membership required.");
  }
  return group;
}

export async function getMemberGroup(groupId: string, userId: string) {
  return requireGroupMember(await groupRepository.findById(groupId), userId);
}

export function writeLedger<T>(
  groupId: string,
  userId: string,
  operation: (group: GroupRecord, session: ClientSession) => Promise<T>,
): Promise<T> {
  return mongoose.connection.transaction(async session => {
    // Lock the group before reading ledger records so financial writes share one conflict point.
    const group = requireGroupMember(await groupRepository.lockLedger(groupId, session), userId);
    return operation(group, session);
  }, { readPreference: "primary", readConcern: { level: "snapshot" }, writeConcern: { w: "majority" } });
}

export async function createGroup(name: string, description: string, userId: string) {
  const group = await groupRepository.create(name, description, userId);
  return publicGroup(group, await memberProfiles([group]));
}

export async function listGroups(userId: string) {
  const groups = await groupRepository.listForMember(userId);
  const profiles = await memberProfiles(groups);
  return groups.map(group => publicGroup(group, profiles));
}

export async function getGroup(groupId: string, userId: string) {
  const group = await getMemberGroup(groupId, userId);
  return publicGroup(group, await memberProfiles([group]));
}

export async function addMember(groupId: string, userId: string, email: string) {
  const group = await getMemberGroup(groupId, userId);
  if (group.createdBy.toString() !== userId) {
    throw new ApiError(403, "Only the group creator can add members.");
  }
  const member = await userRepository.findByEmail(email);
  if (!member) throw new ApiError(404, "User not found.");
  const updated = await groupRepository.addMember(groupId, userId, member._id.toString());
  if (!updated) throw new ApiError(409, "User is already a group member.");
  return publicGroup(updated, await memberProfiles([updated]));
}
