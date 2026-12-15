// Expo Crypto is native; in tests use Node's UUID generator.
jest.mock('expo-crypto', () => ({ randomUUID: () => require('crypto').randomUUID() }));
