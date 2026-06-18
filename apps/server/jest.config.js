module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  testMatch: ['**/__tests__/**/*.test.ts'],
  verbose: true,
  forceExit: true,
  clearMocks: true,
  resetMocks: true,
  restoreMocks: true,
  moduleNameMapper: {
    '^uuid$': '<rootDir>/src/__tests__/mocks/uuid.ts',
    '^ioredis$': '<rootDir>/src/__tests__/mocks/ioredis.ts',
    '^bullmq$': '<rootDir>/src/__tests__/mocks/bullmq.ts',
  },
};
