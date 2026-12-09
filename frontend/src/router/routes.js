const routes = [
  {
    path: '/',
    component: () => import('../layouts/MainLayout.vue'),
    meta: { requiresAuth: true },
    children: [
      {
        path: '',
        name: 'dashboard',
        component: () => import('../pages/DashboardPage.vue')
      },
      {
        path: 'engagements',
        name: 'engagements',
        component: () => import('../pages/EngagementsPage.vue')
      },
      {
        path: 'engagements/:id',
        name: 'engagement-detail',
        component: () => import('../pages/EngagementDetail.vue')
      },
      {
        path: 'engagements/:engagementId/findings/:findingId',
        name: 'finding-editor',
        component: () => import('../pages/FindingEditor.vue')
      },
      {
        path: 'attack-matrix',
        name: 'attack-matrix',
        component: () => import('../pages/AttackMatrix.vue')
      },
      {
        path: 'templates',
        name: 'templates',
        component: () => import('../pages/TemplatesPage.vue')
      },
      {
        path: 'admin/engagement-types',
        name: 'engagement-types',
        component: () => import('../pages/EngagementTypesPage.vue')
      },
      {
        path: 'admin/users',
        name: 'admin-users',
        component: () => import('../pages/UsersPage.vue')
      },
      {
        path: 'admin/audit-logs',
        name: 'audit-logs',
        component: () => import('../pages/AuditLogsPage.vue')
      },
      {
        path: 'profile',
        name: 'profile',
        component: () => import('../pages/ProfilePage.vue')
      }
    ]
  },
  {
    path: '/login',
    name: 'login',
    component: () => import('../pages/LoginPage.vue')
  },
  {
    path: '/:catchAll(.*)*',
    component: () => import('../pages/ErrorNotFound.vue')
  }
]

export default routes