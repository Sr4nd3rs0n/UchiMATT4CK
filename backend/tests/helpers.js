const request = require('supertest');
const app = require('../src/app');
const { User } = require('../src/models');

async function createUser(overrides = {}) {
  const data = {
    username: 'testadmin',
    email: 'admin@test.com',
    passwordHash: 'SecureP@ss2026!',
    role: 'admin',
    ...overrides
  };
  return User.create(data);
}

function extractRefreshCookie(res) {
  const cookies = res.headers['set-cookie'] || [];
  const match = cookies.find(c => c.startsWith('refreshToken='));
  if (!match) return null;
  return match.split(';')[0].split('=').slice(1).join('=');
}

async function loginAs(username = 'testadmin', password = 'SecureP@ss2026!') {
  const res = await request(app)
    .post('/api/auth/login')
    .send({ username, password });
  const refreshToken = extractRefreshCookie(res);
  return { ...res.body, refreshToken };
}

async function createAndLogin(overrides = {}) {
  await createUser(overrides);
  const username = overrides.username || 'testadmin';
  return loginAs(username);
}

module.exports = { createUser, loginAs, createAndLogin, app };
