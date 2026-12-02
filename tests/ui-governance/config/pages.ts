export interface UITarget {
  app: 'web' | 'admin';
  baseUrl: string;
  routes: Array<{ path: string; readySelector?: string }>;
}

export const isolatedUiGovernance = process.env.UI_GOVERNANCE_ISOLATED === '1';

export const targets: UITarget[] = [
  {
    app: 'web',
    baseUrl: 'http://127.0.0.1:3000',
    routes: [
      { path: '/' },
      { path: '/?auth=true', readySelector: '[role="dialog"][aria-labelledby="auth-modal-title"]' },
    ]
  },
  {
    app: 'admin',
    baseUrl: 'http://127.0.0.1:3002',
    routes: [
      { path: '/login', readySelector: 'form' },
      ...(isolatedUiGovernance ? [] : [{ path: '/scanner' }, { path: '/ticket-management' }]),
    ],
  }
];
