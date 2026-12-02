// @ts-check
import nextConfig from 'eslint-config-next/core-web-vitals';

import frontendRules from '../../scripts/frontend-eslint-rules.mjs';

export default [
  ...nextConfig,
  {
    ...frontendRules,
    rules: {
      ...frontendRules.rules,
      'no-nested-ternary': 'off',
      '@typescript-eslint/no-explicit-any': 'off',
    },
  },
];
