import { User } from "../models/user.model.js";

export const userRepository = {
  create: (data: { name: string; email: string; passwordHash: string }) => User.create(data),
  findByEmail: (email: string) => User.findOne({ email }).lean().exec(),
  findForLogin: (email: string) => User.findOne({ email }).select("+passwordHash").lean().exec(),
  findById: (id: string) => User.findById(id).lean().exec(),
  findMembers: (ids: string[]) => User.find({ _id: { $in: ids } }).lean().exec(),
};
