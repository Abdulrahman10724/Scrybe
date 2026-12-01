import crypto from "crypto";
import { ObjectId } from "mongodb";

import { getCollection } from "../config/db.config.js";
import { createIndexSafe } from "./index-util.js";

const COLLECTION_NAME = "users";

const getUsersCollection = () => getCollection(COLLECTION_NAME);

const ensureUserIndexes = async () => {
  await createIndexSafe(getUsersCollection(), { email: 1 }, { unique: true });
  await createIndexSafe(getUsersCollection(), { emailVerificationTokenHash: 1 });
  await createIndexSafe(getUsersCollection(), { passwordResetTokenHash: 1 }, { sparse: true });
};

const sanitizeUser = (user) => {
  if (!user) {
    return null;
  }

  // Never expose secrets or internal token state to clients.
  const {
    password,
    tokenVersion,
    emailVerificationTokenHash,
    emailVerificationExpiresAt,
    passwordResetTokenHash,
    passwordResetExpiresAt,
    ...safeUser
  } = user;

  return {
    ...safeUser,
    id: safeUser._id ? safeUser._id.toString() : safeUser.id,
  };
};

const findUserByEmail = async (email) =>
  getUsersCollection().findOne({ email: email.trim().toLowerCase() });

const findUserById = async (id) =>
  getUsersCollection().findOne({ _id: new ObjectId(id) });

const createUser = async ({ name, email, password }) => {
  const now = new Date();
  const userDocument = {
    name: name.trim(),
    email: email.trim().toLowerCase(),
    password,
    emailVerified: false,
    tokenVersion: 0,
    emailVerificationTokenHash: null,
    emailVerificationExpiresAt: null,
    createdAt: now,
    updatedAt: now,
  };

  const result = await getUsersCollection().insertOne(userDocument);

  return {
    ...userDocument,
    _id: result.insertedId,
  };
};

const hashVerificationToken = (token) =>
  crypto.createHash("sha256").update(token).digest("hex");

const setEmailVerificationToken = async (userId, token) => {
  const tokenHash = hashVerificationToken(token);
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

  await getUsersCollection().updateOne(
    { _id: new ObjectId(userId) },
    {
      $set: {
        emailVerificationTokenHash: tokenHash,
        emailVerificationExpiresAt: expiresAt,
        updatedAt: new Date(),
      },
    },
  );

  return { tokenHash, expiresAt };
};

const clearEmailVerificationToken = async (userId) => {
  await getUsersCollection().updateOne(
    { _id: new ObjectId(userId) },
    {
      $set: {
        emailVerificationTokenHash: null,
        emailVerificationExpiresAt: null,
        updatedAt: new Date(),
      },
    },
  );
};

const findUserByVerificationToken = async (token) => {
  const tokenHash = hashVerificationToken(token);
  return getUsersCollection().findOne({
    emailVerificationTokenHash: tokenHash,
  });
};

const markEmailVerified = async (userId) => {
  await getUsersCollection().updateOne(
    { _id: new ObjectId(userId) },
    {
      $set: {
        emailVerified: true,
        updatedAt: new Date(),
      },
    },
  );
};

const PASSWORD_RESET_TTL_MS = 60 * 60 * 1000; // 1 hour

const setPasswordResetToken = async (userId, token) => {
  const expiresAt = new Date(Date.now() + PASSWORD_RESET_TTL_MS);
  await getUsersCollection().updateOne(
    { _id: new ObjectId(userId) },
    {
      $set: {
        passwordResetTokenHash: hashVerificationToken(token),
        passwordResetExpiresAt: expiresAt,
        updatedAt: new Date(),
      },
    },
  );
  return { expiresAt };
};

const findUserByPasswordResetToken = async (token) =>
  getUsersCollection().findOne({ passwordResetTokenHash: hashVerificationToken(token) });

// Single use: the token hash is matched and cleared in one atomic update, so
// two concurrent resets with the same link can't both succeed. Also bumps
// tokenVersion so every outstanding access token dies.
const consumePasswordResetToken = async (token, hashedPassword) =>
  getUsersCollection().findOneAndUpdate(
    {
      passwordResetTokenHash: hashVerificationToken(token),
      passwordResetExpiresAt: { $gt: new Date() },
    },
    {
      $set: {
        password: hashedPassword,
        passwordResetTokenHash: null,
        passwordResetExpiresAt: null,
        updatedAt: new Date(),
      },
      $inc: { tokenVersion: 1 },
    },
    { returnDocument: "after", includeResultMetadata: false },
  );

const clearPasswordResetToken = async (userId) =>
  getUsersCollection().updateOne(
    { _id: new ObjectId(userId) },
    { $set: { passwordResetTokenHash: null, passwordResetExpiresAt: null, updatedAt: new Date() } },
  );

const getTokenVersion = (user) => (Number.isInteger(user?.tokenVersion) ? user.tokenVersion : 0);

// Invalidates every access token issued so far for this user.
const incrementTokenVersion = async (userId) => {
  const updated = await getUsersCollection().findOneAndUpdate(
    { _id: new ObjectId(userId) },
    { $inc: { tokenVersion: 1 }, $set: { updatedAt: new Date() } },
    { returnDocument: "after", includeResultMetadata: false },
  );
  return getTokenVersion(updated);
};

export {
  setPasswordResetToken,
  findUserByPasswordResetToken,
  consumePasswordResetToken,
  clearPasswordResetToken,
  getTokenVersion,
  incrementTokenVersion,
  COLLECTION_NAME,
  ensureUserIndexes,
  sanitizeUser,
  findUserByEmail,
  findUserById,
  createUser,
  hashVerificationToken,
  setEmailVerificationToken,
  clearEmailVerificationToken,
  findUserByVerificationToken,
  markEmailVerified,
};

export default {
  COLLECTION_NAME,
  ensureUserIndexes,
  sanitizeUser,
  findUserByEmail,
  findUserById,
  createUser,
  hashVerificationToken,
  setEmailVerificationToken,
  clearEmailVerificationToken,
  findUserByVerificationToken,
  markEmailVerified,
};
