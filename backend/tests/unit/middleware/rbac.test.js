const { authorize, authorizeFindingEdit } = require('../../../src/middleware/rbac');

describe('Middleware RBAC', () => {

  function mockReqRes(user = {}, body = {}) {
    return {
      req: { user, body },
      res: {
        status: vi.fn().mockReturnThis(),
        json: vi.fn().mockReturnThis()
      },
      next: vi.fn()
    };
  }

  // ── authorize ───────────────────────────────────────────────
  describe('authorize()', () => {
    it('permite acceso si el rol está en la lista', () => {
      const { req, res, next } = mockReqRes({ role: 'admin' });
      authorize('lead', 'admin')(req, res, next);
      expect(next).toHaveBeenCalled();
      expect(res.status).not.toHaveBeenCalled();
    });

    it('deniega acceso si el rol no está en la lista', () => {
      const { req, res, next } = mockReqRes({ role: 'red' });
      authorize('lead', 'admin')(req, res, next);
      expect(res.status).toHaveBeenCalledWith(403);
      expect(next).not.toHaveBeenCalled();
    });

    it('devuelve 401 si no hay usuario autenticado', () => {
      const { req, res, next } = mockReqRes(null);
      req.user = null;
      authorize('admin')(req, res, next);
      expect(res.status).toHaveBeenCalledWith(401);
    });
  });

  // ── authorizeFindingEdit ────────────────────────────────────
  describe('authorizeFindingEdit()', () => {
    it('permite a lead editar cualquier campo', () => {
      const { req, res, next } = mockReqRes(
        { role: 'lead' },
        { redTeam: {}, blueTeam: {}, title: 'x' }
      );
      req.engagementRole = 'lead';
      authorizeFindingEdit(req, res, next);
      expect(next).toHaveBeenCalled();
    });

    it('permite a admin editar cualquier campo', () => {
      const { req, res, next } = mockReqRes(
        { role: 'admin' },
        { redTeam: {}, blueTeam: {} }
      );
      req.engagementRole = 'admin';
      authorizeFindingEdit(req, res, next);
      expect(next).toHaveBeenCalled();
    });

    it('permite a red editar campos redTeam, title y status', () => {
      const { req, res, next } = mockReqRes(
        { role: 'red' },
        { redTeam: { procedure: 'test' }, title: 'New', status: 'draft' }
      );
      req.engagementRole = 'red';
      authorizeFindingEdit(req, res, next);
      expect(next).toHaveBeenCalled();
    });

    it('impide a red editar campos blueTeam', () => {
      const { req, res, next } = mockReqRes(
        { role: 'red' },
        { blueTeam: { detectionStatus: 'detected' } }
      );
      req.engagementRole = 'red';
      authorizeFindingEdit(req, res, next);
      expect(res.status).toHaveBeenCalledWith(403);
    });

    it('impide a blue editar campos redTeam', () => {
      const { req, res, next } = mockReqRes(
        { role: 'blue' },
        { redTeam: { procedure: 'test' } }
      );
      req.engagementRole = 'blue';
      authorizeFindingEdit(req, res, next);
      expect(res.status).toHaveBeenCalledWith(403);
    });

    it('permite a blue editar blueTeam y status', () => {
      const { req, res, next } = mockReqRes(
        { role: 'blue' },
        { blueTeam: { detectionStatus: 'detected' }, status: 'in_review' }
      );
      req.engagementRole = 'blue';
      authorizeFindingEdit(req, res, next);
      expect(next).toHaveBeenCalled();
    });
  });
});
