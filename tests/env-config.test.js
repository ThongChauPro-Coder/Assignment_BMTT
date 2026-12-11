const envPath = '../source/src/config/env';
const requiredKeys = ['DB_HOST', 'DB_PORT', 'DB_NAME', 'DB_USER', 'DB_PASSWORD', 'SESSION_SECRET', 'NODE_ENV'];
const originalEnv = Object.fromEntries(requiredKeys.map(key => [key, process.env[key]]));

beforeEach(() => {
    process.env.DB_HOST = '127.0.0.1';
    process.env.DB_PORT = '3306';
    process.env.DB_NAME = 'university_records_test';
    process.env.DB_USER = 'root';
    process.env.DB_PASSWORD = '';
    process.env.SESSION_SECRET = 'test-session-secret';
    process.env.NODE_ENV = 'test';
    jest.resetModules();
});

afterAll(() => {
    for (const key of requiredKeys) {
        if (originalEnv[key] === undefined) delete process.env[key];
        else process.env[key] = originalEnv[key];
    }
});

test('allows an explicitly empty DB password outside production', () => {
    expect(require(envPath).db.password).toBe('');
});

test('rejects an empty DB password in production', () => {
    process.env.NODE_ENV = 'production';
    expect(() => require(envPath)).toThrow('Missing environment variable DB_PASSWORD');
});

test('rejects a short session secret in production', () => {
    process.env.NODE_ENV = 'production';
    process.env.DB_PASSWORD = 'test-db-password';
    process.env.SESSION_SECRET = 'x'.repeat(31);
    expect(() => require(envPath)).toThrow('SESSION_SECRET must be at least 32 characters in production');
});

test('accepts a 32-character session secret in production', () => {
    process.env.NODE_ENV = 'production';
    process.env.DB_PASSWORD = 'test-db-password';
    process.env.SESSION_SECRET = 'x'.repeat(32);
    expect(require(envPath).session.secret).toBe('x'.repeat(32));
});
