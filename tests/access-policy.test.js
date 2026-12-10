const { canViewStudentRecord, hasAuditorRoleConflict } = require('../source/src/services/access-policy');

test('Security Auditor must be assigned to a separate account', () => {
    expect(hasAuditorRoleConflict(['Security Auditor'])).toBe(false);
    expect(hasAuditorRoleConflict(['Lecturer', 'Security Auditor'])).toBe(true);
    expect(hasAuditorRoleConflict(['Student', 'Security Auditor'])).toBe(true);
});

test('non-auditor role combinations are evaluated by their individual grants', () => {
    expect(hasAuditorRoleConflict(['Lecturer', 'Registrar'])).toBe(false);
    expect(hasAuditorRoleConflict(['Student', 'Lecturer'])).toBe(false);
});

test('Student and Lecturer grants combine only when each record scope is satisfied', () => {
    expect(canViewStudentRecord(['Student', 'Lecturer'], { isOwnRecord: false, isAssignedRoster: true })).toBe(true);
    expect(canViewStudentRecord(['Student', 'Lecturer'], { isOwnRecord: false, isAssignedRoster: false })).toBe(false);
    expect(canViewStudentRecord(['Student', 'Lecturer'], { isOwnRecord: true, isAssignedRoster: false })).toBe(true);
});
