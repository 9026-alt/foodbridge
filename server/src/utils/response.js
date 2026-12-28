export function sendSuccess(res, { statusCode = 200, message = 'Success', data = null, meta = null } = {}) {
  const payload = { success: true, message };
  if (data !== null) payload.data = data;
  if (meta !== null) payload.meta = meta;
  return res.status(statusCode).json(payload);
}

export function sanitizeUser(user) {
  if (!user) return null;
  const { passwordHash, ...safeUser } = user;
  if (Array.isArray(safeUser.addresses)) {
    safeUser.addresses = safeUser.addresses.map((addr) => ({
      ...addr,
      latitude: addr.latitude !== undefined ? Number(addr.latitude) : addr.latitude,
      longitude: addr.longitude !== undefined ? Number(addr.longitude) : addr.longitude,
    }));
    const primary = safeUser.addresses.find((a) => a.isPrimary) ?? safeUser.addresses[0] ?? null;
    safeUser.primaryAddress = primary;
  }
  return safeUser;
}
