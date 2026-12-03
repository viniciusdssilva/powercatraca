const { dirname } = require('node:path');
const { verifyMotor } = require('./scripts/verify-motor.cjs');
verifyMotor();
const { execFileSync } = require('node:child_process');
execFileSync(process.execPath, [
  require.resolve('./scripts/generate-portal-reader.cjs'),
  '--check',
]);

const expoJestDirectory = dirname(require.resolve('jest-expo/package.json'));

module.exports = {
  projects: [
    {
      displayName: 'unit',
      // Use the Jest 30 environment supplied by Expo, rather than RN's legacy Jest 29 one.
      testEnvironment: require.resolve('jest-environment-node', { paths: [expoJestDirectory] }),
      testMatch: ['<rootDir>/tests/unit/**/*.test.ts'],
      transform: {
        '^.+\\.[jt]s$': ['babel-jest', { presets: ['babel-preset-expo'] }],
      },
    },
    {
      displayName: 'components',
      preset: 'jest-expo',
      testMatch: ['<rootDir>/tests/components/**/*.test.tsx'],
      moduleNameMapper: {
        '\\.(css|sass|scss)$': '<rootDir>/tests/mocks/style-mock.cjs',
      },
    },
  ],
  verbose: true,
  clearMocks: true,
  watchman: false,
  collectCoverageFrom: [
    'src/domain/**/*.{js,ts}',
    'src/hooks/use-day-marks.ts',
    'src/portal/**/*.{cjs,ts,tsx}',
    'src/storage/**/*.ts',
    'src/components/{journey-*,preferred-exit-picker,privacy-notice,schedule-editor}.tsx',
    '!src/**/*.d.ts',
    '!src/portal/{portal-view.types.ts,read-marks-script.cjs}',
  ],
  coverageDirectory: 'coverage',
  coveragePathIgnorePatterns: ['/tests/'],
  coverageReporters: ['text', 'html', 'lcov', 'json-summary'],
  coverageThreshold: {
    global: { branches: 84, functions: 89, lines: 90, statements: 87 },
  },
};
