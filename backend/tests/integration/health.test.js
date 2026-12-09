const request = require('supertest');
const { app } = require('../helpers');

describe('GET /api/health', () => {
  it('devuelve status ok', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.service).toBe('uchimattack');
    expect(res.body.timestamp).toBeDefined();
  });
});

describe('Rutas no encontradas', () => {
  it('devuelve 404 para ruta inexistente', async () => {
    const res = await request(app).get('/api/this-does-not-exist');
    expect(res.status).toBe(404);
    expect(res.body.error).toBe('Ruta no encontrada');
  });
});
