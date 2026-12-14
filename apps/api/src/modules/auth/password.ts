import bcrypt from 'bcryptjs';

const ROUNDS = 10;

export const hashPassword = (password: string) => bcrypt.hash(password, ROUNDS);

export const verifyPassword = (password: string, hash: string) => bcrypt.compare(password, hash);

/** Hash palsu untuk username yang tidak ada, supaya waktu respons login sama (username tidak bisa ditebak). */
export const DUMMY_HASH = bcrypt.hashSync('tidak-dipakai', ROUNDS);
