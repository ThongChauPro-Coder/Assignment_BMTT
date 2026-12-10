function hasAuditorRoleConflict(roles) {
    const assigned = new Set(roles);
    return assigned.has('Security Auditor') && assigned.size > 1;
}

function canViewStudentRecord(roles, { isOwnRecord, isAssignedRoster }) {
    return roles.includes('Registrar')
        || (roles.includes('Student') && isOwnRecord)
        || (roles.includes('Lecturer') && isAssignedRoster);
}

module.exports = { canViewStudentRecord, hasAuditorRoleConflict };
