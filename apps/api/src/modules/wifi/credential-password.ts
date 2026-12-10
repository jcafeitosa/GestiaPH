// Hash de senha de hotspot de residente (M70 §4.1). bcrypt ($2b$) é aceito por FreeRADIUS como Crypt-Password no PAP.
// A senha em claro nunca é persistida nem registrada em log.
export const RESIDENT_HASH_COST = 12;

export async function hashResidentPassword(password: string): Promise<string> {
  return Bun.password.hash(password, { algorithm: "bcrypt", cost: RESIDENT_HASH_COST });
}

export async function verifyResidentPassword(password: string, hash: string): Promise<boolean> {
  return Bun.password.verify(password, hash);
}
