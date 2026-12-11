
const envPath = '../source/src/config/env';

const requiredKeys = [
    'DB_HOST',
    'DB_PORT',
    'DB_NAME',
    'DB_USER',
    'DB_PASSWORD',
    'SESSION_SECRET',
    'NODE_ENV'
];

const originalEnv = Object.fromEntries(
    requiredKeys.map(key => [key, process.env[key]])
);

beforeEach(() => {
    process.env.DB_HOST = '127.0.0.1';
    process.env.DB_PORT = '3306';
    process.env.DB_NAME = 'university_records_test';
    process.env.DB_USER = 'urs_test_app';
    process.env.DB_PASSWORD = 'test-db-password';
    process.env.SESSION_SECRET = 'x'.repeat(32);
    process.env.NODE_ENV = 'test';

    jest.resetModules();
});

afterEach(() => {
    for (const key of requiredKeys) {
        if (originalEnv[key] === undefined) {
            delete process.env[key];
        } else {
            process.env[key] = originalEnv[key];
        }
    }

    jest.resetModules();
});

test('allows an explicitly empty DB password in test environment', () => {
    process.env.DB_PASSWORD = '';

    expect(require(envPath).db.password).toBe('');
});

test('rejects an empty DB password in production', () => {
    process.env.NODE_ENV = 'production';
    process.env.DB_PASSWORD = '';

    expect(() => require(envPath)).toThrow(
        /DB_PASSWORD|Database password/i
    );
});

test('rejects a short session secret in production', () => {
    process.env.NODE_ENV = 'production';
    process.env.SESSION_SECRET = 'x'.repeat(31);

    expect(() => require(envPath)).toThrow(
        /SESSION_SECRET|session secret/i
    );
});

test('accepts a 32-character session secret in production', () => {
    process.env.NODE_ENV = 'production';
    process.env.SESSION_SECRET = 'x'.repeat(32);

    const config = require(envPath);

    expect(config.session.secret).toBe('x'.repeat(32));
});

test('rejects root database account in production', () => {
    process.env.NODE_ENV = 'production';
    process.env.DB_USER = 'root';

    expect(() => require(envPath)).toThrow(
        'Use a dedicated restricted database account'
    );
});

test('rejects admin database account in production', () => {
    process.env.NODE_ENV = 'production';
    process.env.DB_USER = 'admin';

    expect(() => require(envPath)).toThrow(
        'Use a dedicated restricted database account'
    );
});

test('accepts a dedicated database account in production', () => {
    process.env.NODE_ENV = 'production';
    process.env.DB_USER = 'urs_app';

    const config = require(envPath);

    expect(config.db.user).toBe('urs_app');
});

test('rejects root database account in development', () => {
    process.env.NODE_ENV = 'development';
    process.env.DB_USER = 'root';

    expect(() => require(envPath)).toThrow(
        'Use a dedicated restricted database account'
    );
});

test('accepts a valid development configuration', () => {
    process.env.NODE_ENV = 'development';
    process.env.DB_USER = 'urs_app';

    expect(() => require(envPath)).not.toThrow();
});
