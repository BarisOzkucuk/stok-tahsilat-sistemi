/** @type {import('jest').Config} */
module.exports = {
  moduleFileExtensions: ['js', 'json', 'ts'],
  rootDir: '.',
  testRegex: '.*\\.spec\\.ts$',
  transform: {
    '^.+\\.ts$': ['ts-jest', { tsconfig: '<rootDir>/tsconfig.json' }],
  },
  testEnvironment: 'node',
  setupFiles: ['<rootDir>/test/jest-setup.ts'],
  moduleNameMapper: {
    '^@stok/shared$': '<rootDir>/../../packages/shared/dist/index.js',
  },
  testTimeout: 20000,
};
