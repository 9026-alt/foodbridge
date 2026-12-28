import jwt from 'jsonwebtoken';

export function signAuthToken(payload, secret, expiresIn = '7d') {
  return jwt.sign(payload, secret, {
    algorithm: 'HS256',
    expiresIn,
  });
}

export function verifyAuthToken(token, secret) {
  return jwt.verify(token, secret, {
    algorithms: ['HS256'],
  });
}
