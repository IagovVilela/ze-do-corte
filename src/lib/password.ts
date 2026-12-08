import bcrypt from "bcryptjs";

const ROUNDS = 12;

/**
 * Hash bcrypt válido só para equalizar tempo em login quando o usuário não existe
 * (evita timing que revela se o e-mail está cadastrado).
 */
export const DUMMY_PASSWORD_HASH =
  "$2a$12$3PuM8glZ8dA0i.X8H6GOyePZMCE82um6Kg1.oMIN2mZYURfctWWki";

function bcryptHash(plain: string, rounds: number): Promise<string> {
  return new Promise((resolve, reject) => {
    bcrypt.hash(plain, rounds, (err, hashed) => {
      if (err || !hashed) reject(err ?? new Error("bcrypt.hash falhou"));
      else resolve(hashed);
    });
  });
}

function bcryptCompare(plain: string, hash: string): Promise<boolean> {
  return new Promise((resolve, reject) => {
    bcrypt.compare(plain, hash, (err, same) => {
      if (err) reject(err);
      else resolve(Boolean(same));
    });
  });
}

/** bcryptjs async — evita travar o event loop do Next em cost 12. */
export async function hashPassword(plain: string): Promise<string> {
  return bcryptHash(plain, ROUNDS);
}

export async function verifyPassword(
  plain: string,
  hash: string,
): Promise<boolean> {
  return bcryptCompare(plain, hash);
}
