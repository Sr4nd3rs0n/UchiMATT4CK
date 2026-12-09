const errorHandler = require('../../../src/middleware/errorHandler');

describe('Middleware errorHandler', () => {

  function mockReqRes() {
    return {
      req: { method: 'POST', path: '/test', ip: '127.0.0.1', user: null },
      res: {
        status: vi.fn().mockReturnThis(),
        json: vi.fn().mockReturnThis()
      },
      next: vi.fn()
    };
  }

  it('maneja ValidationError de Mongoose → 400', () => {
    const { req, res, next } = mockReqRes();
    const err = new Error('Validation failed');
    err.name = 'ValidationError';
    err.errors = {
      name: { message: 'El nombre es requerido' },
      scope: { message: 'El scope es requerido' }
    };

    errorHandler(err, req, res, next);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
      error: 'Error de validacion',
      details: expect.arrayContaining(['El nombre es requerido'])
    }));
  });

  it('maneja error de duplicado MongoDB (11000) → 409', () => {
    const { req, res, next } = mockReqRes();
    const err = new Error('Duplicate key');
    err.code = 11000;
    err.keyValue = { username: 'admin' };

    errorHandler(err, req, res, next);
    expect(res.status).toHaveBeenCalledWith(409);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
      error: expect.stringContaining('username')
    }));
  });

  it('maneja ZodError → 400', () => {
    const { req, res, next } = mockReqRes();
    const err = new Error('Zod error');
    err.name = 'ZodError';
    err.issues = [
      { path: ['password'], message: 'Demasiado corta' }
    ];

    errorHandler(err, req, res, next);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
      error: 'Datos de entrada invalidos'
    }));
  });

  it('maneja JsonWebTokenError → 401', () => {
    const { req, res, next } = mockReqRes();
    const err = new Error('invalid token');
    err.name = 'JsonWebTokenError';

    errorHandler(err, req, res, next);
    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json).toHaveBeenCalledWith({ error: 'Token invalido' });
  });

  it('maneja TokenExpiredError → 401', () => {
    const { req, res, next } = mockReqRes();
    const err = new Error('jwt expired');
    err.name = 'TokenExpiredError';

    errorHandler(err, req, res, next);
    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json).toHaveBeenCalledWith({ error: 'Token expirado' });
  });

  it('error genérico → 500 con mensaje opaco', () => {
    const { req, res, next } = mockReqRes();
    const err = new Error('algo interno explotó');

    errorHandler(err, req, res, next);
    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({
      error: 'Error interno del servidor'
    });
  });

  it('usa statusCode personalizado si existe', () => {
    const { req, res, next } = mockReqRes();
    const err = new Error('Not Found custom');
    err.statusCode = 404;

    errorHandler(err, req, res, next);
    expect(res.status).toHaveBeenCalledWith(404);
  });
});
