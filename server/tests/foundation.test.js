import test from 'node:test';
import assert from 'node:assert/strict';
import { registerSchema, loginSchema } from '../src/validators/auth.validator.js';
import { updateVerificationSchema } from '../src/validators/admin.validator.js';
import { signAuthToken, verifyAuthToken } from '../src/utils/jwt.js';
import { hashPassword, comparePassword } from '../src/utils/password.js';
import { sanitizeUser } from '../src/utils/response.js';
import { authorizeRoles, requireVerifiedOrg } from '../src/middleware/authorize.js';

const validDonorPayload = {
  name: 'Meera Nair',
  email: 'MEERA@GREENBISTRO.ORG',
  password: 'Password123',
  phone: '+91-80-4111-2201',
  role: 'DONOR',
  organizationName: 'Green Leaf Bistro',
  organizationType: 'RESTAURANT',
  address: '42 12th Main Road, Koramangala',
  city: 'Bengaluru',
  latitude: 12.935193,
  longitude: 77.624481,
};

test('registerSchema accepts valid donor and lowercases email', () => {
  const result = registerSchema.safeParse(validDonorPayload);
  assert.equal(result.success, true);
  assert.equal(result.data.email, 'meera@greenbistro.org');
});

test('registerSchema strictly rejects ADMIN self-registration', () => {
  const result = registerSchema.safeParse({
    ...validDonorPayload,
    role: 'ADMIN',
    organizationType: 'PLATFORM',
  });
  assert.equal(result.success, false);
});

test('registerSchema rejects mismatched role and organizationType', () => {
  const result = registerSchema.safeParse({
    ...validDonorPayload,
    role: 'DONOR',
    organizationType: 'NGO',
  });
  assert.equal(result.success, false);
  assert.ok(result.error.issues.some((i) => i.path.includes('organizationType')));
});

test('registerSchema rejects out-of-range latitude/longitude', () => {
  const result = registerSchema.safeParse({
    ...validDonorPayload,
    latitude: 95,
    longitude: -200,
  });
  assert.equal(result.success, false);
});

test('loginSchema validates email and non-empty password', () => {
  assert.equal(
    loginSchema.safeParse({ email: 'user@example.org', password: 'secret' }).success,
    true
  );
  assert.equal(
    loginSchema.safeParse({ email: 'not-an-email', password: 'secret' }).success,
    false
  );
});

test('updateVerificationSchema accepts valid statuses only', () => {
  assert.equal(
    updateVerificationSchema.safeParse({ status: 'VERIFIED', note: 'Checked' }).success,
    true
  );
  assert.equal(
    updateVerificationSchema.safeParse({ status: 'APPROVED' }).success,
    false
  );
});

test('JWT sign and verify round-trip works with HS256', () => {
  const secret = 'test-secret-key-at-least-32-chars-long';
  const token = signAuthToken({ sub: 'user-123', role: 'DONOR' }, secret, '1h');
  const decoded = verifyAuthToken(token, secret);
  assert.equal(decoded.sub, 'user-123');
  assert.equal(decoded.role, 'DONOR');
});

test('bcrypt password hashing and comparison succeed', async () => {
  const hash = await hashPassword('StrongPass1');
  assert.notEqual(hash, 'StrongPass1');
  assert.equal(await comparePassword('StrongPass1', hash), true);
  assert.equal(await comparePassword('WrongPass1', hash), false);
});

test('sanitizeUser strips passwordHash and computes primaryAddress', () => {
  const sanitized = sanitizeUser({
    id: '1',
    name: 'Test',
    passwordHash: 'secret-hash',
    addresses: [{ id: 'a1', isPrimary: true, latitude: '12.97', longitude: '77.59' }],
  });
  assert.equal('passwordHash' in sanitized, false);
  assert.equal(sanitized.primaryAddress.latitude, 12.97);
  assert.equal(sanitized.primaryAddress.longitude, 77.59);
});

test('authorizeRoles blocks unauthorized roles with 403', () => {
  const middleware = authorizeRoles('ADMIN');
  let capturedErr = null;
  middleware({ user: { role: 'DONOR' } }, {}, (err) => {
    capturedErr = err;
  });
  assert.equal(capturedErr?.statusCode, 403);
  assert.equal(capturedErr?.code, 'ROLE_FORBIDDEN');
});

test('requireVerifiedOrg blocks PENDING orgs and allows VERIFIED orgs and ADMIN', () => {
  let pendingErr = null;
  requireVerifiedOrg(
    { user: { role: 'DONOR', verificationStatus: 'PENDING' } },
    {},
    (err) => {
      pendingErr = err;
    }
  );
  assert.equal(pendingErr?.statusCode, 403);
  assert.equal(pendingErr?.code, 'ORG_NOT_VERIFIED');

  let verifiedErr = null;
  requireVerifiedOrg(
    { user: { role: 'RECEIVER', verificationStatus: 'VERIFIED' } },
    {},
    (err) => {
      verifiedErr = err;
    }
  );
  assert.equal(verifiedErr, undefined);

  let adminErr = null;
  requireVerifiedOrg(
    { user: { role: 'ADMIN', verificationStatus: 'PENDING' } },
    {},
    (err) => {
      adminErr = err;
    }
  );
  assert.equal(adminErr, undefined);
});
